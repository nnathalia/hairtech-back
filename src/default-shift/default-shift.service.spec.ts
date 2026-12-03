import { BadRequestException, ConflictException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { DrizzleDB } from '../db/database.constants';
import { DefaultShiftService } from './default-shift.service';

const range = (startTime: string, endTime: string) => ({ startTime, endTime });

/** Any chain of query-builder calls that, awaited, gives `result`. */
function query(result: () => Promise<unknown>): unknown {
  const chain: unknown = new Proxy(() => chain, {
    get: (_, key) =>
      key === 'then'
        ? (onFulfilled?: (value: unknown) => unknown, onRejected?: (error: unknown) => unknown) =>
            result().then(onFulfilled, onRejected)
        : () => chain,
  });
  return chain;
}

describe('DefaultShiftService', () => {
  let service: DefaultShiftService;
  // What each select finds, in order
  let selects: unknown[][];
  // The writes, in order
  let ops: string[];
  let inserted: unknown;
  let locked: boolean;
  // The default shift row, once created
  let shift: { id: string } | undefined;

  beforeEach(() => {
    selects = [];
    ops = [];
    inserted = undefined;
    locked = false;
    shift = undefined;

    const db = {
      select: () => query(() => Promise.resolve(selects.shift() ?? [])),
      // update(defaultShifts).set().returning(): the existing shift, if any
      update: () => ({
        set: () => ({
          returning: () => {
            ops.push('update shift');
            return Promise.resolve(shift ? [shift] : []);
          },
        }),
      }),
      insert: () => ({
        values: (rows: unknown) => {
          // insert(defaultShifts).values({}).returning(): creates the shift
          if (!Array.isArray(rows)) {
            return {
              returning: () => {
                ops.push('create shift');
                shift = { id: 'shift-1' };
                return Promise.resolve([shift]);
              },
            };
          }
          ops.push('insert');
          inserted = rows;
          return Promise.resolve();
        },
      }),
      delete: () => {
        ops.push('delete');
        return Promise.resolve();
      },
      execute: () => {
        locked = true;
        return Promise.resolve();
      },
      // The transaction runs on the same fake db
      transaction: (run: (tx: unknown) => Promise<unknown>) => run(db),
    } as unknown as DrizzleDB;

    const config = { getOrThrow: () => 'America/Sao_Paulo' } as unknown as ConfigService;
    service = new DefaultShiftService(db, config);
  });

  describe('get', () => {
    it('answers the ranges as HH:MM, in order', async () => {
      selects = [
        [
          { start: '08:00:00', end: '12:00:00' },
          { start: '13:00:00', end: '18:00:00' },
        ],
      ];
      await expect(service.get()).resolves.toEqual({
        timeRanges: [range('08:00', '12:00'), range('13:00', '18:00')],
      });
    });

    it('answers an empty list while the shift is not set', async () => {
      await expect(service.get()).resolves.toEqual({ timeRanges: [] });
    });
  });

  describe('set (RF18)', () => {
    it('replaces every range, in order, with the table locked', async () => {
      shift = { id: 'shift-1' };
      const result = await service.set({
        timeRanges: [range('13:00', '18:00'), range('08:00', '12:00')],
      });

      expect(locked).toBe(true);
      expect(ops).toEqual(['update shift', 'delete', 'insert']);
      expect(inserted).toEqual([
        { defaultShiftId: 'shift-1', startTime: '08:00', endTime: '12:00' },
        { defaultShiftId: 'shift-1', startTime: '13:00', endTime: '18:00' },
      ]);
      expect(result).toEqual({ timeRanges: [range('08:00', '12:00'), range('13:00', '18:00')] });
    });

    it('creates the default shift, the parent of the ranges, the first time it is set', async () => {
      await service.set({ timeRanges: [range('08:00', '18:00')] });

      expect(ops).toEqual(['update shift', 'create shift', 'delete', 'insert']);
      expect(inserted).toEqual([
        { defaultShiftId: 'shift-1', startTime: '08:00', endTime: '18:00' },
      ]);
    });

    it('accepts a range that starts exactly when the previous one ends', async () => {
      await expect(
        service.set({ timeRanges: [range('08:00', '12:00'), range('12:00', '18:00')] }),
      ).resolves.toEqual({ timeRanges: [range('08:00', '12:00'), range('12:00', '18:00')] });
    });

    it('refuses overlapping ranges (400)', async () => {
      await expect(
        service.set({ timeRanges: [range('08:00', '12:00'), range('11:00', '18:00')] }),
      ).rejects.toThrow(
        new BadRequestException(
          'As faixas 08:00 às 12:00 e 11:00 às 18:00 se sobrepõem. Uma faixa pode começar ' +
            'quando a anterior termina, mas não antes',
        ),
      );
      expect(ops).toEqual([]);
    });

    it('refuses a range that ends before it starts (400)', async () => {
      await expect(service.set({ timeRanges: [range('18:00', '08:00')] })).rejects.toThrow(
        new BadRequestException(
          'A faixa 18:00 às 08:00 termina antes de começar. O fim deve ser depois do início',
        ),
      );
    });

    it('refuses ranges that would leave future appointments outside the schedule (409)', async () => {
      const conflict = (id: string, date: string, startTime: string, professional: string) => ({
        id,
        date,
        startTime,
        status: 'CONFIRMED',
        customer: { name: 'Mariana Costa' },
        service: { name: 'Coloração completa' },
        professional: { name: professional },
      });
      selects = [
        [
          conflict('ag-1', '2026-12-07', '12:30:00', 'Kenji Kishimoto'),
          conflict('ag-2', '2026-12-07', '12:30:00', 'Carla Mendes'),
          conflict('ag-3', '2026-12-09', '18:00:00', 'Kenji Kishimoto'),
        ],
      ];
      const error = await service
        .set({ timeRanges: [range('08:00', '12:00'), range('13:00', '18:00')] })
        .catch((e: unknown) => e);
      expect(error).toEqual(
        new ConflictException(
          'Existem 3 agendamentos futuros que ficariam fora da jornada do profissional ' +
            '(o primeiro em 07/12/2026 às 12:30). Remarque ou cancele antes de alterar a jornada.',
        ),
      );
      // RF18-NF06: the body lists them all, each with its professional (the shift is shared)
      const body = (error as ConflictException).getResponse() as {
        appointments: { id: string; professional: { name: string } }[];
      };
      expect(body.appointments.map((a) => [a.id, a.professional.name])).toEqual([
        ['ag-1', 'Kenji Kishimoto'],
        ['ag-2', 'Carla Mendes'],
        ['ag-3', 'Kenji Kishimoto'],
      ]);
      expect(ops).toEqual([]);
    });
  });
});

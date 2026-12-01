import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { DrizzleDB } from '../db/database.constants';
import type { DefaultShift } from '../db/schema';
import { DefaultShiftService } from './default-shift.service';

const INTEGRAL: DefaultShift = {
  id: '4f8a2c6e-1b3d-4e5f-9a7c-2d4e6f8a0b1c',
  name: 'Integral',
  startTime: '08:00:00',
  endTime: '18:00:00',
};

/** A Postgres error as Drizzle wraps it (code in "cause"). */
const pgError = (code: string) => Object.assign(new Error('query failed'), { cause: { code } });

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
  // What each select ... limit() finds, in order (name check, current shift...)
  let selects: unknown[][];
  // What insert/update/delete ... returning() gives back, or the error it throws
  let written: unknown[];
  let writeError: unknown;
  let saved: Record<string, unknown> | undefined;
  let selectCount: number;
  let locked: boolean;

  beforeEach(() => {
    locked = false;
    selects = [];
    selectCount = 0;
    written = [INTEGRAL];
    writeError = undefined;
    saved = undefined;

    const returning = () => (writeError ? Promise.reject(writeError) : Promise.resolve(written));
    const db = {
      // Any select chain (.from().where().limit(), .innerJoin()...) gives the next result
      select: () => {
        selectCount++;
        return query(() => Promise.resolve(selects.shift() ?? []));
      },
      insert: () => ({
        values: (row: Record<string, unknown>) => {
          saved = row;
          return { returning };
        },
      }),
      update: () => ({
        set: (changes: Record<string, unknown>) => {
          saved = changes;
          return { where: () => ({ returning }) };
        },
      }),
      delete: () => ({ where: () => ({ returning }) }),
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

  describe('create', () => {
    it('saves the shift and answers the times as HH:MM', async () => {
      const result = await service.create({
        name: 'Integral',
        startTime: '08:00',
        endTime: '18:00',
      });
      expect(locked).toBe(true);
      expect(saved).toEqual({ name: 'Integral', startTime: '08:00', endTime: '18:00' });
      expect(result).toEqual({
        id: INTEGRAL.id,
        name: 'Integral',
        startTime: '08:00',
        endTime: '18:00',
      });
    });

    it.each([
      ['18:00', '08:00'],
      ['08:00', '08:00'],
    ])('rejects a shift from %s to %s', async (startTime, endTime) => {
      await expect(service.create({ name: 'Noite', startTime, endTime })).rejects.toThrow(
        new BadRequestException('O fim do turno deve ser depois do início'),
      );
    });

    it('answers 409 when a shift is already registered (only one is allowed)', async () => {
      selects = [[{ id: INTEGRAL.id }]];
      await expect(
        service.create({ name: 'Manhã', startTime: '07:00', endTime: '12:00' }),
      ).rejects.toThrow(
        new ConflictException(
          'Já existe um turno padrão cadastrado. Edite o turno existente em vez de criar outro',
        ),
      );
      expect(saved).toBeUndefined();
    });

    it('answers 409, not 500, when the insert hits the unique name', async () => {
      writeError = pgError('23505');
      await expect(
        service.create({ name: 'Integral', startTime: '08:00', endTime: '18:00' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('update', () => {
    it('requires at least one field', async () => {
      await expect(service.update(INTEGRAL.id, {})).rejects.toBeInstanceOf(BadRequestException);
    });

    it('compares a single new time with the saved one', async () => {
      selects = [[INTEGRAL]];
      await expect(service.update(INTEGRAL.id, { startTime: '19:00' })).rejects.toThrow(
        new BadRequestException('O fim do turno deve ser depois do início'),
      );
    });

    it('updates only the fields that were sent', async () => {
      selects = [[INTEGRAL]];
      await service.update(INTEGRAL.id, { endTime: '17:00' });
      expect(saved).toEqual({ endTime: '17:00' });
    });

    it('answers 404 for an unknown shift', async () => {
      written = [];
      await expect(
        service.update(INTEGRAL.id, { startTime: '07:00', endTime: '12:00' }),
      ).rejects.toThrow(new NotFoundException('Turno padrão não encontrado'));
    });

    it('does not load the saved shift when only the name changes', async () => {
      await service.update(INTEGRAL.id, { name: 'Comercial' });
      expect(selectCount).toBe(1); // just the name check
      expect(saved).toEqual({ name: 'Comercial' });
    });

    it('refuses new hours that would leave future appointments outside the schedule (409)', async () => {
      selects = [[{ date: '2026-12-07', startTime: '16:00:00', total: 3 }]];
      await expect(
        service.update(INTEGRAL.id, { startTime: '08:00', endTime: '12:00' }),
      ).rejects.toThrow(
        new ConflictException(
          'Existem 3 agendamentos futuros que ficariam fora da jornada do profissional ' +
            '(o primeiro em 07/12/2026 às 16:00). Remarque ou cancele antes de alterar a jornada.',
        ),
      );
      expect(saved).toBeUndefined();
    });

    it('answers 400, not 500, when another edit made the shift end before it starts', async () => {
      selects = [[INTEGRAL]];
      writeError = pgError('23514');
      await expect(service.update(INTEGRAL.id, { startTime: '17:00' })).rejects.toThrow(
        new BadRequestException('O fim do turno deve ser depois do início'),
      );
    });
  });

  describe('remove', () => {
    it('answers 404 for an unknown shift', async () => {
      written = [];
      await expect(service.remove(INTEGRAL.id)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('answers 409 when a work schedule uses the shift', async () => {
      writeError = pgError('23503');
      await expect(service.remove(INTEGRAL.id)).rejects.toThrow(
        new ConflictException(
          'Este turno padrão está em uso por algum profissional e não pode ser excluído',
        ),
      );
    });
  });

  describe('assertExists', () => {
    it('answers 400 for a shift that does not exist', async () => {
      await expect(service.assertExists(INTEGRAL.id)).rejects.toThrow(
        new BadRequestException('O turno padrão informado não existe'),
      );
    });

    it('does nothing when no shift was sent', async () => {
      await expect(service.assertExists(undefined)).resolves.toBeUndefined();
    });
  });
});

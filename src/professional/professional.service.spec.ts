import { BadRequestException, ConflictException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { DrizzleDB } from '../db/database.constants';
import { ProfessionalService, type DbExecutor } from './professional.service';

const KENJI_USER = 'c2a7e4b9-5d1f-4e3a-8b6c-9f0d2e4a6b8c';
const CARLA_USER = 'e8b3d1f6-2a4c-4b9e-8d7a-1c3f5e7a9b2d';
const KENJI_PRO = 'd5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a';
const CARLA_PRO = 'a9c4e2b7-3d5f-4a1e-9b8c-6d2f4a8e1c3b';
const COLORISTA = '9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f';
const MANICURE = '3d678f3a-906f-47a8-af17-f44609d4e025';
const INTEGRAL = '4f8a2c6e-1b3d-4e5f-9a7c-2d4e6f8a0b1c';
const MANHA = '6b1d3f5a-7c9e-4a2b-8d4f-1e3a5c7b9d2f';

const dialect = new PgDialect();
/** The SQL and parameters of a where condition, to check which rows a write touches. */
const render = (condition: unknown) => dialect.sqlToQuery(condition as SQL);

/**
 * Any chain of query-builder calls (.from().where()...) that, awaited, gives `result`.
 * `onWhere` receives the argument of .where(), when it's called.
 */
function query(result: () => Promise<unknown>, onWhere?: (condition: unknown) => void): unknown {
  const chain: unknown = new Proxy(() => chain, {
    get: (_, key) =>
      key === 'then'
        ? (onFulfilled?: (value: unknown) => unknown, onRejected?: (error: unknown) => unknown) =>
            result().then(onFulfilled, onRejected)
        : (...args: unknown[]) => {
            if (key === 'where') onWhere?.(args[0]);
            return chain;
          },
  });
  return chain;
}

interface Write {
  op: 'insert' | 'delete' | 'update';
  values?: unknown;
  where?: { sql: string; params: unknown[] };
}

describe('ProfessionalService', () => {
  // Results of the selects, in the order they run
  let selects: unknown[][];
  // What each write received, in order
  let writes: Write[];
  let service: ProfessionalService;
  let db: DbExecutor;

  beforeEach(() => {
    selects = [];
    writes = [];
    const recordWhere = (write: Write) => (condition: unknown) => {
      write.where = render(condition);
    };
    db = {
      select: () => query(() => Promise.resolve(selects.shift() ?? [])),
      insert: () => ({
        values: (values: unknown) => {
          writes.push({ op: 'insert', values });
          return query(() => Promise.resolve([{ id: KENJI_PRO }]));
        },
      }),
      update: () => ({
        set: (values: unknown) => {
          const write: Write = { op: 'update', values };
          writes.push(write);
          return query(() => Promise.resolve([]), recordWhere(write));
        },
      }),
      delete: () => {
        const write: Write = { op: 'delete' };
        writes.push(write);
        return query(() => Promise.resolve([]), recordWhere(write));
      },
    } as unknown as DbExecutor;
    const config = { getOrThrow: () => 'America/Sao_Paulo' } as unknown as ConfigService;
    service = new ProfessionalService(db as unknown as DrizzleDB, config);
  });

  describe('findByUserIds', () => {
    it('groups specialties and the work schedule by user, with day names', async () => {
      selects = [
        [
          { id: KENJI_PRO, userId: KENJI_USER },
          { id: CARLA_PRO, userId: CARLA_USER },
        ],
        [
          { professionalId: KENJI_PRO, id: COLORISTA, name: 'Colorista' },
          { professionalId: CARLA_PRO, id: MANICURE, name: 'Manicure & Pedicure' },
          { professionalId: KENJI_PRO, id: MANICURE, name: 'Manicure & Pedicure' },
        ],
        [
          {
            professionalId: KENJI_PRO,
            dayOfWeek: 1,
            ownStart: null,
            ownEnd: null,
            shiftId: INTEGRAL,
            shiftName: 'Integral',
            shiftStart: '08:00:00',
            shiftEnd: '18:00:00',
          },
          {
            professionalId: CARLA_PRO,
            dayOfWeek: 7,
            ownStart: '09:00:00',
            ownEnd: '13:00:00',
            shiftId: null,
            shiftName: null,
            shiftStart: null,
            shiftEnd: null,
          },
        ],
      ];

      const result = await service.findByUserIds([KENJI_USER, CARLA_USER]);

      expect(result.get(KENJI_USER)).toEqual({
        id: KENJI_PRO,
        specialties: [
          { id: COLORISTA, name: 'Colorista' },
          { id: MANICURE, name: 'Manicure & Pedicure' },
        ],
        workDays: ['MONDAY'],
        workSchedule: [
          {
            dayOfWeek: 'MONDAY',
            dayName: 'Segunda-feira',
            dayShortName: 'Seg',
            defaultShift: { id: INTEGRAL, name: 'Integral' },
            startTime: '08:00',
            endTime: '18:00',
          },
        ],
      });
      // A day with its own hours has no default shift
      expect(result.get(CARLA_USER)?.workSchedule).toEqual([
        {
          dayOfWeek: 'SUNDAY',
          dayName: 'Domingo',
          dayShortName: 'Dom',
          defaultShift: null,
          startTime: '09:00',
          endTime: '13:00',
        },
      ]);
    });

    it('does not query anything without users', async () => {
      const spy = jest.spyOn(db, 'select');
      await expect(service.findByUserIds([])).resolves.toEqual(new Map());
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('assertSpecialtiesExist', () => {
    it('passes when every specialty exists', async () => {
      selects = [[{ id: COLORISTA }, { id: MANICURE }]];
      await expect(service.assertSpecialtiesExist([COLORISTA, MANICURE])).resolves.toBeUndefined();
    });

    it('answers 400 when one of them does not exist', async () => {
      selects = [[{ id: COLORISTA }]];
      await expect(service.assertSpecialtiesExist([COLORISTA, MANICURE])).rejects.toThrow(
        new BadRequestException('Uma ou mais especialidades informadas não existem'),
      );
    });
  });

  describe('create', () => {
    it('creates one work schedule day per work day, all with the chosen default shift', async () => {
      await service.create(db, KENJI_USER, {
        specialtyIds: [COLORISTA],
        workDays: ['MONDAY', 'SUNDAY'],
        defaultShiftId: INTEGRAL,
      });

      expect(writes.map(({ op, values }) => ({ op, values }))).toEqual([
        { op: 'insert', values: { userId: KENJI_USER } },
        { op: 'delete', values: undefined },
        { op: 'insert', values: [{ professionalId: KENJI_PRO, specialtyId: COLORISTA }] },
        {
          op: 'insert',
          values: [
            { professionalId: KENJI_PRO, dayOfWeek: 1, defaultShiftId: INTEGRAL },
            { professionalId: KENJI_PRO, dayOfWeek: 7, defaultShiftId: INTEGRAL },
          ],
        },
      ]);
    });
  });

  describe('update', () => {
    // Monday uses Integral; Saturday has its own hours
    const CURRENT = [
      { id: 'row-mon', dayOfWeek: 1, defaultShiftId: INTEGRAL },
      { id: 'row-sat', dayOfWeek: 6, defaultShiftId: null },
    ];
    const NO_CONFLICTS: unknown[] = [];

    it('keeps the days that stay, removes only the others and adds new ones with the shift in use', async () => {
      selects = [[{ id: KENJI_PRO }], CURRENT, NO_CONFLICTS];

      await service.update(db, KENJI_USER, { workDays: ['MONDAY', 'TUESDAY'] });

      expect(writes).toHaveLength(2);
      // Only Saturday's row is deleted
      expect(writes[0].op).toBe('delete');
      expect(writes[0].where?.params).toEqual(['row-sat']);
      expect(writes[1]).toEqual({
        op: 'insert',
        values: [{ professionalId: KENJI_PRO, dayOfWeek: 2, defaultShiftId: INTEGRAL }],
      });
    });

    it('does not remove a day that has future appointments (409)', async () => {
      selects = [
        [{ id: KENJI_PRO }],
        CURRENT,
        [{ date: '2026-12-05', startTime: '16:00:00', total: 2 }],
      ];

      await expect(service.update(db, KENJI_USER, { workDays: ['MONDAY'] })).rejects.toThrow(
        new ConflictException(
          'Existem 2 agendamentos futuros que ficariam fora da jornada do profissional ' +
            '(o primeiro em 05/12/2026 às 16:00). Remarque ou cancele antes de alterar a jornada.',
        ),
      );
      expect(writes).toEqual([]);
    });

    it('switches only the days that use a default shift, after adding the new days', async () => {
      selects = [
        [{ id: KENJI_PRO }],
        CURRENT,
        [{ start: '07:00:00', end: '12:00:00' }], // the new shift
        NO_CONFLICTS,
      ];

      await service.update(db, KENJI_USER, {
        workDays: ['MONDAY', 'SATURDAY', 'WEDNESDAY'],
        defaultShiftId: MANHA,
      });

      expect(writes).toHaveLength(2);
      expect(writes[0]).toEqual({
        op: 'insert',
        values: [{ professionalId: KENJI_PRO, dayOfWeek: 3, defaultShiftId: MANHA }],
      });
      // Saturday (own hours) must not get a default shift: the update filters by it
      expect(writes[1].values).toEqual({ defaultShiftId: MANHA });
      expect(writes[1].where?.sql).toContain('"default_shift_id" is not null');
      expect(writes[1].where?.params).toEqual([KENJI_PRO]);
    });

    it('does not switch the shift when future appointments would fall outside it (409)', async () => {
      selects = [
        [{ id: KENJI_PRO }],
        [{ start: '07:00:00', end: '12:00:00' }],
        [{ date: '2026-12-07', startTime: '16:00:00', total: 1 }],
      ];

      await expect(service.update(db, KENJI_USER, { defaultShiftId: MANHA })).rejects.toThrow(
        new ConflictException(
          'Existe 1 agendamento futuro que ficaria fora da jornada do profissional ' +
            '(o primeiro em 07/12/2026 às 16:00). Remarque ou cancele antes de alterar a jornada.',
        ),
      );
      expect(writes).toEqual([]);
    });

    it('does not touch the schedule when only the specialties are sent', async () => {
      selects = [[{ id: KENJI_PRO }]];

      await service.update(db, KENJI_USER, { specialtyIds: [COLORISTA] });

      expect(writes.map((w) => w.op)).toEqual(['delete', 'insert']);
      expect(writes[1].values).toEqual([{ professionalId: KENJI_PRO, specialtyId: COLORISTA }]);
    });

    it('requires a default shift for new days when no remaining day uses one', async () => {
      selects = [[{ id: KENJI_PRO }], CURRENT, NO_CONFLICTS];

      await expect(
        service.update(db, KENJI_USER, { workDays: ['SATURDAY', 'SUNDAY'] }),
      ).rejects.toThrow(
        new BadRequestException(
          'Informe o turno padrão (defaultShiftId) para os novos dias de atendimento',
        ),
      );
    });

    it('creates the profile of a professional registered before this feature', async () => {
      selects = [[]];

      await service.update(db, KENJI_USER, { specialtyIds: [COLORISTA] });

      expect(writes[0]).toEqual({ op: 'insert', values: { userId: KENJI_USER } });
    });
  });
});

import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { SQL } from 'drizzle-orm';
import { PgDialect } from 'drizzle-orm/pg-core';
import type { SessionUser } from '../auth/types/jwt-payload';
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
const INTEGRAL_SHIFT = { id: INTEGRAL, name: 'Integral', startTime: '08:00', endTime: '18:00' };
const KENJI = { sub: KENJI_USER, role: 'PROFESSIONAL' } as SessionUser;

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
      // The transaction runs on the same fake db
      transaction: (run: (tx: unknown) => Promise<unknown>) => run(db),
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
            id: 'row-kenji-mon',
            professionalId: KENJI_PRO,
            dayOfWeek: 1,
            shiftId: INTEGRAL,
            shiftName: 'Integral',
            shiftStart: '08:00:00',
            shiftEnd: '18:00:00',
          },
          {
            id: 'row-carla-sun',
            professionalId: CARLA_PRO,
            dayOfWeek: 7,
            shiftId: INTEGRAL,
            shiftName: 'Integral',
            shiftStart: '08:00:00',
            shiftEnd: '18:00:00',
          },
        ],
        // Carla's own ranges on Sunday, ordered by start
        [
          { workScheduleId: 'row-carla-sun', start: '09:00:00', end: '12:00:00' },
          { workScheduleId: 'row-carla-sun', start: '14:00:00', end: '17:30:00' },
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
            defaultShift: INTEGRAL_SHIFT,
            customHours: false,
            timeRanges: [{ startTime: '08:00', endTime: '18:00' }],
            startTime: '08:00',
            endTime: '18:00',
          },
        ],
      });
      // A day with its own ranges uses them instead of the shift (RN26)
      expect(result.get(CARLA_USER)?.workSchedule).toEqual([
        {
          dayOfWeek: 'SUNDAY',
          dayName: 'Domingo',
          dayShortName: 'Dom',
          defaultShift: INTEGRAL_SHIFT,
          customHours: true,
          timeRanges: [
            { startTime: '09:00', endTime: '12:00' },
            { startTime: '14:00', endTime: '17:30' },
          ],
          startTime: '09:00',
          endTime: '17:30',
        },
      ]);
    });

    it('does not query anything without users', async () => {
      const spy = jest.spyOn(db, 'select');
      await expect(service.findByUserIds([])).resolves.toEqual(new Map());
      expect(spy).not.toHaveBeenCalled();
    });
  });

  describe('list (CSU10, RN06)', () => {
    const KENJI_PROFILE_ROWS = [
      [{ id: KENJI_PRO, userId: KENJI_USER }],
      [{ professionalId: KENJI_PRO, id: COLORISTA, name: 'Colorista' }],
      [
        {
          id: 'row-kenji-mon',
          professionalId: KENJI_PRO,
          dayOfWeek: 1,
          shiftId: INTEGRAL,
          shiftName: 'Integral',
          shiftStart: '08:00:00',
          shiftEnd: '18:00:00',
        },
      ],
      [],
    ];

    it('returns the active professionals with their profile and name, using professional.id', async () => {
      selects = [[{ userId: KENJI_USER, name: 'Kenji Kishimoto' }], ...KENJI_PROFILE_ROWS];

      const result = await service.list({});

      expect(result).toEqual([
        {
          id: KENJI_PRO,
          userId: KENJI_USER,
          name: 'Kenji Kishimoto',
          specialties: [{ id: COLORISTA, name: 'Colorista' }],
          workDays: ['MONDAY'],
          workSchedule: [expect.objectContaining({ dayOfWeek: 'MONDAY', customHours: false })],
        },
      ]);
    });

    it('filters by the specialty the service requires', async () => {
      const wheres: unknown[] = [];
      jest.spyOn(db, 'select').mockImplementation(
        () =>
          query(
            () => Promise.resolve(selects.shift() ?? []),
            (w) => wheres.push(w),
          ) as never,
      );
      selects = [[{ specialtyId: COLORISTA }], []];

      await expect(service.list({ serviceId: 'svc-coloracao' })).resolves.toEqual([]);

      // The service lookup, then the list, filtered by active, role and the service's specialty
      expect(render(wheres[0]).params).toEqual(['svc-coloracao']);
      const list = render(wheres[1]);
      expect(list.params).toEqual(expect.arrayContaining([true, 'PROFESSIONAL', COLORISTA]));
      expect(list.sql).toContain('"professional_specialties"');
    });

    it('answers 400 when the service does not exist', async () => {
      selects = [[]];
      await expect(service.list({ serviceId: 'svc-inexistente' })).rejects.toThrow(
        new BadRequestException('O serviço informado não existe'),
      );
    });

    it('returns an empty list without querying the profiles when nobody matches', async () => {
      selects = [[]];
      const spy = jest.spyOn(db, 'select');

      await expect(service.list({ search: 'ninguem' })).resolves.toEqual([]);
      expect(spy).toHaveBeenCalledTimes(1);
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
    // Monday and Saturday use Integral
    const CURRENT = [
      { id: 'row-mon', dayOfWeek: 1, defaultShiftId: INTEGRAL },
      { id: 'row-sat', dayOfWeek: 6, defaultShiftId: INTEGRAL },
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

    it('switches the shift of every day, after adding the new days', async () => {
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
      // Days with their own ranges get the new shift too, but keep using their ranges (RN26)
      expect(writes[1].values).toEqual({ defaultShiftId: MANHA });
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

    it('requires a default shift for new days when none of the current days stays', async () => {
      selects = [[{ id: KENJI_PRO }], CURRENT, NO_CONFLICTS];

      await expect(service.update(db, KENJI_USER, { workDays: ['SUNDAY'] })).rejects.toThrow(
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

  describe('setDayTimeRanges (RN23, RN24, RN26, RN29)', () => {
    const PROFILE = [{ id: KENJI_PRO }];
    // Monday is authorized, with the Integral shift
    const MONDAY = [
      {
        id: 'row-mon',
        shiftId: INTEGRAL,
        shiftName: 'Integral',
        shiftStart: '08:00:00',
        shiftEnd: '18:00:00',
      },
    ];
    const NO_RANGES: unknown[] = [];
    const NO_CONFLICTS: unknown[] = [];
    const range = (startTime: string, endTime: string) => ({ startTime, endTime });

    it('replaces the ranges of an authorized day, several per day, in order', async () => {
      selects = [PROFILE, MONDAY, NO_RANGES, NO_CONFLICTS];

      const day = await service.setDayTimeRanges(KENJI, 'MONDAY', {
        timeRanges: [range('13:00', '18:00'), range('08:00', '12:00')],
      });

      expect(writes[0].op).toBe('delete');
      expect(writes[0].where?.params).toEqual(['row-mon']);
      expect(writes[1]).toEqual({
        op: 'insert',
        values: [
          { workScheduleId: 'row-mon', startTime: '08:00', endTime: '12:00' },
          { workScheduleId: 'row-mon', startTime: '13:00', endTime: '18:00' },
        ],
      });
      expect(day).toEqual({
        dayOfWeek: 'MONDAY',
        dayName: 'Segunda-feira',
        dayShortName: 'Seg',
        defaultShift: INTEGRAL_SHIFT,
        customHours: true,
        timeRanges: [range('08:00', '12:00'), range('13:00', '18:00')],
        startTime: '08:00',
        endTime: '18:00',
      });
    });

    it('accepts a range that starts exactly when the previous one ends', async () => {
      selects = [PROFILE, MONDAY, NO_RANGES, NO_CONFLICTS];
      await expect(
        service.setDayTimeRanges(KENJI, 'MONDAY', {
          timeRanges: [range('08:00', '12:00'), range('12:00', '14:00')],
        }),
      ).resolves.toMatchObject({ customHours: true });
    });

    it('goes back to the default shift with an empty list', async () => {
      selects = [PROFILE, MONDAY, [{ start: '09:00:00', end: '12:00:00' }], NO_CONFLICTS];

      const day = await service.setDayTimeRanges(KENJI, 'MONDAY', { timeRanges: [] });

      expect(writes.map((w) => w.op)).toEqual(['delete']);
      expect(day).toMatchObject({
        customHours: false,
        timeRanges: [range('08:00', '18:00')],
      });
    });

    it('refuses overlapping ranges (400, RN24)', async () => {
      await expect(
        service.setDayTimeRanges(KENJI, 'MONDAY', {
          timeRanges: [range('08:00', '12:00'), range('11:00', '14:00')],
        }),
      ).rejects.toThrow(
        new BadRequestException(
          'As faixas 08:00 às 12:00 e 11:00 às 14:00 se sobrepõem. Uma faixa pode começar ' +
            'quando a anterior termina, mas não antes',
        ),
      );
      expect(writes).toEqual([]);
    });

    it('refuses a range that ends before it starts (400)', async () => {
      await expect(
        service.setDayTimeRanges(KENJI, 'MONDAY', { timeRanges: [range('14:00', '13:00')] }),
      ).rejects.toThrow(
        new BadRequestException(
          'A faixa 14:00 às 13:00 termina antes de começar. O fim deve ser depois do início',
        ),
      );
    });

    it('refuses a day the admin did not authorize (400, RN23)', async () => {
      selects = [PROFILE, []];
      await expect(
        service.setDayTimeRanges(KENJI, 'SUNDAY', { timeRanges: [range('08:00', '12:00')] }),
      ).rejects.toThrow(
        new BadRequestException(
          'Domingo não é um dia de atendimento autorizado pelo administrador. Só é possível ' +
            'cadastrar faixas nos dias da sua jornada',
        ),
      );
      expect(writes).toEqual([]);
    });

    it('refuses ranges that would leave future appointments out (409, RN29)', async () => {
      selects = [
        PROFILE,
        MONDAY,
        NO_RANGES,
        [{ date: '2026-12-07', startTime: '12:30:00', total: 1 }],
      ];
      await expect(
        service.setDayTimeRanges(KENJI, 'MONDAY', {
          timeRanges: [range('08:00', '12:00'), range('13:00', '18:00')],
        }),
      ).rejects.toThrow(ConflictException);
      expect(writes).toEqual([]);
    });

    it('answers 404 without a professional profile', async () => {
      selects = [[]];
      await expect(service.setDayTimeRanges(KENJI, 'MONDAY', { timeRanges: [] })).rejects.toThrow(
        new NotFoundException('Perfil profissional não encontrado'),
      );
    });
  });
});

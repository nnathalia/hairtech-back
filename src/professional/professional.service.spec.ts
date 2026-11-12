import { BadRequestException } from '@nestjs/common';
import type { DrizzleDB } from '../db/database.constants';
import { ProfessionalService, type DbExecutor } from './professional.service';

const KENJI_USER = 'c2a7e4b9-5d1f-4e3a-8b6c-9f0d2e4a6b8c';
const CARLA_USER = 'e8b3d1f6-2a4c-4b9e-8d7a-1c3f5e7a9b2d';
const KENJI_PRO = 'd5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a';
const CARLA_PRO = 'a9c4e2b7-3d5f-4a1e-9b8c-6d2f4a8e1c3b';
const COLORISTA = '9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f';
const MANICURE = '3d678f3a-906f-47a8-af17-f44609d4e025';

/** Any chain of query-builder calls (.from().where()...) that, awaited, gives `result`. */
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

describe('ProfessionalService', () => {
  // Results of the selects, in the order they run
  let selects: unknown[][];
  // What each insert/delete received, in order
  let writes: { op: 'insert' | 'delete'; values?: unknown }[];
  let service: ProfessionalService;
  let db: DbExecutor;

  beforeEach(() => {
    selects = [];
    writes = [];
    db = {
      select: () => query(() => Promise.resolve(selects.shift() ?? [])),
      insert: () => ({
        values: (values: unknown) => {
          writes.push({ op: 'insert', values });
          return query(() => Promise.resolve([{ id: KENJI_PRO }]));
        },
      }),
      delete: () => {
        writes.push({ op: 'delete' });
        return query(() => Promise.resolve([]));
      },
    } as unknown as DbExecutor;
    service = new ProfessionalService(db as unknown as DrizzleDB);
  });

  describe('findByUserIds', () => {
    it('groups specialties and work days by user', async () => {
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
          { professionalId: KENJI_PRO, dayOfWeek: 1 },
          { professionalId: CARLA_PRO, dayOfWeek: 6 },
        ],
      ];

      const result = await service.findByUserIds([KENJI_USER, CARLA_USER]);

      expect(result.get(KENJI_USER)).toEqual({
        id: KENJI_PRO,
        specialties: [
          { id: COLORISTA, name: 'Colorista' },
          { id: MANICURE, name: 'Manicure & Pedicure' },
        ],
        workDays: [1],
      });
      expect(result.get(CARLA_USER)?.workDays).toEqual([6]);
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
    it('creates the profile with its specialties and work days', async () => {
      await service.create(db, KENJI_USER, { specialtyIds: [COLORISTA], workDays: [1, 6] });

      expect(writes).toEqual([
        { op: 'insert', values: { userId: KENJI_USER } },
        { op: 'delete' },
        { op: 'insert', values: [{ professionalId: KENJI_PRO, specialtyId: COLORISTA }] },
        { op: 'delete' },
        {
          op: 'insert',
          values: [
            { professionalId: KENJI_PRO, dayOfWeek: 1 },
            { professionalId: KENJI_PRO, dayOfWeek: 6 },
          ],
        },
      ]);
    });
  });

  describe('update', () => {
    it('replaces only the list that was sent', async () => {
      selects = [[{ id: KENJI_PRO }]];

      await service.update(db, KENJI_USER, { workDays: [0] });

      expect(writes).toEqual([
        { op: 'delete' },
        { op: 'insert', values: [{ professionalId: KENJI_PRO, dayOfWeek: 0 }] },
      ]);
    });

    it('creates the profile of a professional registered before this feature', async () => {
      selects = [[]];

      await service.update(db, KENJI_USER, { specialtyIds: [COLORISTA] });

      expect(writes[0]).toEqual({ op: 'insert', values: { userId: KENJI_USER } });
    });
  });
});

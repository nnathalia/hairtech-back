import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { DrizzleDB } from '../db/database.constants';
import type { Specialty } from '../db/schema';
import { SpecialtyService } from './specialty.service';

const COLORISTA: Specialty = {
  id: '9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f',
  name: 'Colorista',
  description: 'Coloração, mechas, luzes e correção de cor.',
};

/** A Postgres error as Drizzle wraps it (code in "cause"). */
const pgError = (code: string) => Object.assign(new Error('query failed'), { cause: { code } });

describe('SpecialtyService', () => {
  let service: SpecialtyService;
  // What the name check (select ... where name = ?) finds
  let sameName: { id: string }[];
  // What insert/update/delete ... returning() gives back, or the error it throws
  let written: unknown[];
  let writeError: unknown;
  let saved: Record<string, unknown> | undefined;
  // What blocks a deletion (RN34), in query order: services, then professionals
  let counts: number[];
  let names: { name: string }[][];

  beforeEach(() => {
    sameName = [];
    written = [COLORISTA];
    writeError = undefined;
    saved = undefined;

    counts = [];
    names = [];

    const returning = () => (writeError ? Promise.reject(writeError) : Promise.resolve(written));
    // Names of what blocks a deletion: select().from()[.innerJoin()...].where().orderBy().limit()
    const namesQuery: Record<string, unknown> = {
      innerJoin: () => namesQuery,
      where: () => ({ orderBy: () => ({ limit: () => Promise.resolve(names.shift() ?? []) }) }),
    };
    const db = {
      // db.select().from().where().limit() (name check), or the names query above
      select: () => ({
        from: () => ({
          ...namesQuery,
          where: () => ({
            limit: () => Promise.resolve(sameName),
            orderBy: () => ({ limit: () => Promise.resolve(names.shift() ?? []) }),
          }),
        }),
      }),
      $count: () => Promise.resolve(counts.shift() ?? 0),
      // db.insert().values(row).returning()
      insert: () => ({
        values: (row: Record<string, unknown>) => {
          saved = row;
          return { returning };
        },
      }),
      // db.update().set(changes).where().returning()
      update: () => ({
        set: (changes: Record<string, unknown>) => {
          saved = changes;
          return { where: () => ({ returning }) };
        },
      }),
      // db.delete().where().returning()
      delete: () => ({ where: () => ({ returning }) }),
      // The delete runs in a savepoint: the work gets the same mock
      transaction: (work: (tx: unknown) => Promise<unknown>) => work(db),
    } as unknown as DrizzleDB;

    service = new SpecialtyService(db);
  });

  describe('create', () => {
    it('saves an empty description as null', async () => {
      await service.create({ name: 'Colorista', description: '' });
      expect(saved).toEqual({ name: 'Colorista', description: null });
    });

    it('answers 409 when the name is already in use', async () => {
      sameName = [{ id: COLORISTA.id }];
      await expect(service.create({ name: 'colorísta' })).rejects.toThrow(
        new ConflictException('Já existe uma especialidade com esse nome'),
      );
    });

    it('answers 409 when another request takes the name first', async () => {
      writeError = pgError('23505');
      await expect(service.create({ name: 'Colorista' })).rejects.toBeInstanceOf(ConflictException);
    });
  });

  describe('update', () => {
    it('requires at least one field', async () => {
      await expect(service.update(COLORISTA.id, {})).rejects.toBeInstanceOf(BadRequestException);
    });

    it('updates only the fields that were sent, and null clears the description', async () => {
      await service.update(COLORISTA.id, { description: null });
      expect(saved).toEqual({ description: null });
    });

    it('answers 404 for an unknown specialty', async () => {
      written = [];
      await expect(service.update(COLORISTA.id, { name: 'Visagista' })).rejects.toThrow(
        new NotFoundException('Especialidade não encontrada'),
      );
    });
  });

  describe('remove', () => {
    it('answers 404 for an unknown specialty', async () => {
      written = [];
      await expect(service.remove(COLORISTA.id)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('answers 409 telling which services and professionals use it (RN34)', async () => {
      writeError = pgError('23503');
      counts = [1, 2];
      names = [
        [{ name: 'Coloração completa' }],
        [{ name: 'Ana Souza' }, { name: 'Kenji Kishimoto' }],
      ];
      await expect(service.remove(COLORISTA.id)).rejects.toThrow(
        new ConflictException(
          'Não é possível excluir esta especialidade porque existem registros vinculados: ' +
            '1 serviço (Coloração completa) e 2 profissionais (Ana Souza, Kenji Kishimoto).',
        ),
      );
    });
  });
});

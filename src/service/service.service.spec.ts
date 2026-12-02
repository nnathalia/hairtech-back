import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import type { DrizzleDB } from '../db/database.constants';
import type { CreateServiceDto } from './dto/create-service.dto';
import type { ServiceResponseDto } from './dto/service-response.dto';
import { ServiceService } from './service.service';

const CATEGORY_ID = '4e1a7c2b-8d3f-4b6a-9e5c-2f0d1b8a7c63';
const SPECIALTY_ID = '9b2d4f6a-1c3e-4a5b-8d7f-0e2a4c6b8d1f';
const SERVICE_ID = 'b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04';

// Plain objects (not class instances), so they can be spread in the tests
const COLORACAO = {
  id: SERVICE_ID,
  name: 'Coloração completa',
  category: { id: CATEGORY_ID, name: 'Cabelo' },
  specialty: { id: SPECIALTY_ID, name: 'Colorista' },
  durationMinutes: 120,
  price: 250,
  active: true,
} satisfies ServiceResponseDto;

const NEW_SERVICE = {
  name: 'Coloração completa',
  categoryId: CATEGORY_ID,
  specialtyId: SPECIALTY_ID,
  durationMinutes: 120,
  price: 250,
} satisfies CreateServiceDto;

/** A Postgres error as Drizzle wraps it (code in "cause"). */
const pgError = (code: string) => Object.assign(new Error('query failed'), { cause: { code } });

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

describe('ServiceService', () => {
  let service: ServiceService;
  // Results of the selects, in the order they run
  let selects: unknown[][];
  let selectCount: number;
  // Result of insert/update/delete ... returning(), or the error it throws
  let written: unknown[];
  let writeError: unknown;
  let saved: Record<string, unknown> | undefined;
  // Appointments that use the service (RN34)
  let appointmentCount: number;

  beforeEach(() => {
    appointmentCount = 0;
    selects = [];
    selectCount = 0;
    written = [{ id: SERVICE_ID }];
    writeError = undefined;
    saved = undefined;

    const write = () => (writeError ? Promise.reject(writeError) : Promise.resolve(written));
    const db = {
      select: () => {
        selectCount++;
        return query(() => Promise.resolve(selects.shift() ?? []));
      },
      insert: () => ({
        values: (row: Record<string, unknown>) => {
          saved = row;
          return query(write);
        },
      }),
      update: () => ({
        set: (changes: Record<string, unknown>) => {
          saved = changes;
          return query(write);
        },
      }),
      delete: () => query(write),
      $count: () => Promise.resolve(appointmentCount),
      // The delete runs in a savepoint: the work gets the same mock
      transaction: (work: (tx: unknown) => Promise<unknown>) => work(db),
    } as unknown as DrizzleDB;

    service = new ServiceService(db);
  });

  describe('create', () => {
    it('returns the service with the id and name of its category and specialty', async () => {
      // category exists, specialty exists, name is free, then the saved service
      selects = [[{ id: CATEGORY_ID }], [{ id: SPECIALTY_ID }], [], [COLORACAO]];

      await expect(service.create(NEW_SERVICE)).resolves.toEqual(COLORACAO);
      expect(saved).toEqual({ ...NEW_SERVICE, active: true });
    });

    it('answers 400 when the category does not exist', async () => {
      selects = [[], [{ id: SPECIALTY_ID }]];
      await expect(service.create(NEW_SERVICE)).rejects.toThrow(
        new BadRequestException('A categoria informada não existe'),
      );
      expect(saved).toBeUndefined();
    });

    it('answers 400 when the specialty does not exist', async () => {
      selects = [[{ id: CATEGORY_ID }], []];
      await expect(service.create(NEW_SERVICE)).rejects.toThrow(
        new BadRequestException('A especialidade informada não existe'),
      );
    });

    it('answers 409 when the name is already in use', async () => {
      selects = [[{ id: CATEGORY_ID }], [{ id: SPECIALTY_ID }], [{ id: 'outro-servico' }]];
      await expect(service.create(NEW_SERVICE)).rejects.toThrow(
        new ConflictException('Já existe um serviço com esse nome'),
      );
    });

    it('answers 400 when the category is deleted while the service is being saved', async () => {
      selects = [[{ id: CATEGORY_ID }], [{ id: SPECIALTY_ID }], []];
      writeError = pgError('23503');
      await expect(service.create(NEW_SERVICE)).rejects.toBeInstanceOf(BadRequestException);
    });
  });

  describe('findOne', () => {
    it('answers 404 for an unknown service', async () => {
      await expect(service.findOne(SERVICE_ID)).rejects.toThrow(
        new NotFoundException('Serviço não encontrado'),
      );
    });
  });

  describe('update', () => {
    it('requires at least one field', async () => {
      await expect(service.update(SERVICE_ID, {})).rejects.toBeInstanceOf(BadRequestException);
    });

    it('updates only the fields that were sent, without checking the category or specialty', async () => {
      selects = [[{ ...COLORACAO, active: false }]];

      const result = await service.update(SERVICE_ID, { active: false });

      expect(saved).toEqual({ active: false });
      expect(result.active).toBe(false);
      // only the final findOne: no reference or name checks
      expect(selectCount).toBe(1);
    });

    it('checks that a new category exists', async () => {
      selects = [[]];
      await expect(service.update(SERVICE_ID, { categoryId: CATEGORY_ID })).rejects.toThrow(
        new BadRequestException('A categoria informada não existe'),
      );
    });

    it('answers 404 for an unknown service', async () => {
      written = [];
      await expect(service.update(SERVICE_ID, { price: 280.5 })).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('remove', () => {
    it('answers 404 for an unknown service', async () => {
      written = [];
      await expect(service.remove(SERVICE_ID)).rejects.toBeInstanceOf(NotFoundException);
    });

    it('answers 409 telling how many appointments use the service (RN34)', async () => {
      writeError = pgError('23503');
      appointmentCount = 4;
      await expect(service.remove(SERVICE_ID)).rejects.toThrow(
        new ConflictException(
          'Não é possível excluir este serviço porque existem registros vinculados: ' +
            '4 agendamentos. Inative-o (active: false).',
        ),
      );
    });
  });
});

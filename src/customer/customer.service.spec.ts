import { NotFoundException } from '@nestjs/common';
import { drizzle } from 'drizzle-orm/node-postgres';
import type { SessionUser } from '../auth/types/jwt-payload';
import type { DrizzleDB } from '../db/database.constants';
import { CustomerService } from './customer.service';

const MARIANA = {
  id: '2b7e4f1a-9c3d-4e8b-a6f2-5d1c0b9e8a74',
  name: 'Mariana Costa',
  phone: '11987654321',
  birthDate: '1990-05-17',
  notes: null,
};
const COMPLETED = {
  id: '1d9b3f7a-2c4e-4a6b-8d0f-3e5a7c9b1d2f',
  customer: { id: MARIANA.id, name: MARIANA.name, phone: MARIANA.phone },
  service: { id: 'b3f8e2a1-6c4d-4e9f-a7b2-5d1c8e3f9a04', name: 'Coloração completa' },
  professional: { id: 'd5a1c9e2-7b3f-4c8d-9e6a-2f4b8c1d3e5a', name: 'Kenji Kishimoto' },
  date: '2026-11-20',
  startTime: '14:00:00',
  durationMinutes: 120,
  price: 250,
  status: 'COMPLETED',
  notes: null,
};
const ADMIN = { sub: '3f1b2c4d-8e9a-4b7c-9d6e-1a2b3c4d5e6f', role: 'ADMIN' } as SessionUser;

/** Any chain of query-builder calls (.from().innerJoin()...) that, awaited, gives `result`. */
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

/**
 * A real Drizzle instance over a fake pg client: the service builds its queries as in
 * production, and the test sees the SQL and chooses the rows each one returns.
 */
function fakeDatabase(answer: (sql: string) => unknown[]) {
  const queries: string[] = [];
  const client = {
    query: (config: { text: string } | string) => {
      const text = typeof config === 'string' ? config : config.text;
      queries.push(text);
      return Promise.resolve({ rows: answer(text), fields: [], rowCount: 0 });
    },
  };
  return { db: drizzle({ client: client as never }) as unknown as DrizzleDB, queries };
}

const CREATED_AT = new Date('2026-02-10T13:25:00.000Z');
// A row of the list query, in rowMode "array": the customer's columns, then visits and lastVisit
const row = (visits: number | null, lastVisit: string | null) => [
  MARIANA.id,
  MARIANA.name,
  MARIANA.phone,
  MARIANA.birthDate,
  MARIANA.notes,
  CREATED_AT.toISOString(),
  visits,
  lastVisit,
];
/** The total of the page ($count), which reads its row as an object. */
const isCount = (text: string) => text.startsWith('select count(*) as count from');
const MARIANA_RESPONSE = { ...MARIANA, createdAt: CREATED_AT };

describe('CustomerService: visits and "Cliente desde"', () => {
  it('lists each customer with createdAt, visits and last visit', async () => {
    const { db } = fakeDatabase((text) =>
      isCount(text) ? [{ count: 1 }] : [row(4, '2026-11-20')],
    );
    const service = new CustomerService(db);

    const result = await service.findAll({ sort: 'name', page: 1, limit: 20 }, ADMIN);

    expect(result.data).toEqual([{ ...MARIANA_RESPONSE, visits: 4, lastVisit: '2026-11-20' }]);
  });

  it('answers 0 visits and no last visit for a customer who never completed one', async () => {
    const { db } = fakeDatabase((text) => (isCount(text) ? [{ count: 1 }] : [row(null, null)]));
    const service = new CustomerService(db);

    const result = await service.findAll({ sort: 'name', page: 1, limit: 20 }, ADMIN);

    expect(result.data[0]).toMatchObject({ visits: 0, lastVisit: null });
  });

  it('counts only completed appointments, like the history (RN08)', async () => {
    const { db, queries } = fakeDatabase((text) => (isCount(text) ? [{ count: 0 }] : []));
    const service = new CustomerService(db);

    await service.findAll({ sort: 'name', page: 1, limit: 20 }, ADMIN);

    const list = queries.find((text) => text.includes('"visit_stats"'));
    expect(list).toContain('left join (select');
    expect(list).toContain('where "appointments"."status" = $1');
    expect(list).toContain('group by "appointments"."customer_id"');
  });

  it('sorts by name by default and by last visit (newest first, no visits last) on request', async () => {
    const { db, queries } = fakeDatabase((text) => (isCount(text) ? [{ count: 0 }] : []));
    const service = new CustomerService(db);

    await service.findAll({ sort: 'name', page: 1, limit: 20 }, ADMIN);
    await service.findAll({ sort: 'lastVisit', page: 1, limit: 20 }, ADMIN);

    const [byName, byLastVisit] = queries.filter((text) => text.includes('"visit_stats"'));
    expect(byName).toContain('order by "customers"."name" asc, "customers"."id" asc');
    expect(byLastVisit).toContain(
      'order by "last_visit" desc nulls last, "customers"."name" asc, "customers"."id" asc',
    );
  });

  it('returns the visits in the customer profile', async () => {
    const { db } = fakeDatabase(() => [row(2, '2026-11-20')]);
    const service = new CustomerService(db);

    await expect(service.findOne(MARIANA.id, ADMIN)).resolves.toEqual({
      ...MARIANA_RESPONSE,
      visits: 2,
      lastVisit: '2026-11-20',
    });
  });

  it('returns the visits after an edit', async () => {
    const { db } = fakeDatabase((text) =>
      text.startsWith('update')
        ? [row(null, null).slice(0, 6)]
        : text.includes('count(*)')
          ? [[3, '2026-11-20']]
          : [],
    );
    const service = new CustomerService(db);

    await expect(service.update(MARIANA.id, { notes: 'Nova observação' })).resolves.toMatchObject({
      visits: 3,
      lastVisit: '2026-11-20',
      createdAt: CREATED_AT,
    });
  });
});

describe('CustomerService.history (RN08)', () => {
  // Results of the selects, in order: the customer (findOne), the totals, then the history page
  let selects: unknown[][];
  let service: CustomerService;

  beforeEach(() => {
    selects = [];
    const db = {
      select: () => query(() => Promise.resolve(selects.shift() ?? [])),
    } as unknown as DrizzleDB;
    service = new CustomerService(db);
  });

  it('lists the completed appointments, with the end time, pagination and summary', async () => {
    selects = [[{ customer: MARIANA }], [{ total: 1, totalValue: '250.00' }], [COMPLETED]];

    const result = await service.history(MARIANA.id, { page: 1, limit: 20 }, ADMIN);

    expect(result).toEqual({
      data: [{ ...COMPLETED, startTime: '14:00', endTime: '16:00' }],
      meta: { page: 1, limit: 20, total: 1, totalPages: 1 },
      summary: { total: 1, totalValue: 250 },
    });
  });

  it('sums the whole history in the summary, not only the page', async () => {
    selects = [[{ customer: MARIANA }], [{ total: 3, totalValue: '410.10' }], [COMPLETED]];

    const result = await service.history(MARIANA.id, { page: 1, limit: 1 }, ADMIN);

    expect(result.meta).toEqual({ page: 1, limit: 1, total: 3, totalPages: 3 });
    expect(result.summary).toEqual({ total: 3, totalValue: 410.1 });
  });

  it('answers zeroed totals for a customer without completed appointments', async () => {
    selects = [[{ customer: MARIANA }], [{ total: 0, totalValue: '0' }], []];

    const result = await service.history(MARIANA.id, { page: 1, limit: 20 }, ADMIN);

    expect(result.data).toEqual([]);
    expect(result.summary).toEqual({ total: 0, totalValue: 0 });
  });

  it('answers 404 for a customer the user cannot see', async () => {
    selects = [[]];
    await expect(
      service.history(MARIANA.id, { page: 1, limit: 20 }, { ...ADMIN, role: 'PROFESSIONAL' }),
    ).rejects.toThrow(new NotFoundException('Cliente não encontrado'));
  });
});

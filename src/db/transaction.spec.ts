import type { DrizzleDB } from './database.constants';
import { afterCommit, outsideTransaction, runInTransaction, transactionAware } from './transaction';

/** A fake database: each object answers whoAmI() with its name, so we see where a query went. */
function fakeDb() {
  const tx = {
    name: 'tx',
    whoAmI() {
      return this.name;
    },
    // A transaction inside the open one is a savepoint on the same connection
    transaction: (work: (inner: unknown) => Promise<unknown>) => work(tx),
  };
  let transactions = 0;
  const root = {
    name: 'pool',
    whoAmI() {
      return this.name;
    },
    // Like Drizzle: the work's result is committed, its error rolls everything back
    transaction: (work: (t: unknown) => Promise<unknown>) => {
      transactions++;
      return work(tx);
    },
  };
  const db = transactionAware(root as unknown as DrizzleDB) as unknown as typeof root;
  return { db, transactions: () => transactions };
}

describe('transaction context', () => {
  it('sends queries to the pool when no transaction is open', () => {
    const { db } = fakeDb();
    expect(db.whoAmI()).toBe('pool');
  });

  it('sends queries to the open transaction, keeping methods bound to it', async () => {
    const { db } = fakeDb();
    const seen = await runInTransaction(db as unknown as DrizzleDB, async () => {
      // A method taken off the proxy still runs on the transaction (unbound on purpose)
      // oxlint-disable-next-line typescript/unbound-method
      const { whoAmI } = db;
      return [db.whoAmI(), whoAmI()];
    });
    expect(seen).toEqual(['tx', 'tx']);
    expect(db.whoAmI()).toBe('pool');
  });

  it('joins the open transaction instead of opening another', async () => {
    const { db, transactions } = fakeDb();
    const inner = await runInTransaction(db as unknown as DrizzleDB, () =>
      runInTransaction(db as unknown as DrizzleDB, async () => db.whoAmI()),
    );
    expect(inner).toBe('tx');
    expect(transactions()).toBe(1);
  });

  it("turns a service's own db.transaction into a savepoint of the open one", async () => {
    const { db, transactions } = fakeDb();
    await runInTransaction(db as unknown as DrizzleDB, () =>
      db.transaction(async (tx) => expect((tx as { name: string }).name).toBe('tx')),
    );
    expect(transactions()).toBe(1);
  });

  it('runs afterCommit callbacks only after the work finishes, outside the transaction', async () => {
    const { db } = fakeDb();
    const order: string[] = [];
    await runInTransaction(db as unknown as DrizzleDB, async () => {
      afterCommit(() => order.push(`evento (${db.whoAmI()})`));
      order.push('trabalho');
    });
    expect(order).toEqual(['trabalho', 'evento (pool)']);
  });

  it('drops afterCommit callbacks when the transaction is rolled back', async () => {
    const { db } = fakeDb();
    const callback = jest.fn();
    await expect(
      runInTransaction(db as unknown as DrizzleDB, async () => {
        afterCommit(callback);
        throw new Error('falhou');
      }),
    ).rejects.toThrow('falhou');
    expect(callback).not.toHaveBeenCalled();
  });

  it('runs afterCommit at once when no transaction is open', () => {
    const callback = jest.fn();
    afterCommit(callback);
    expect(callback).toHaveBeenCalledTimes(1);
  });

  it('keeps the result when an afterCommit callback throws (the data is committed)', async () => {
    const { db } = fakeDb();
    const result = await runInTransaction(db as unknown as DrizzleDB, async () => {
      afterCommit(() => {
        throw new Error('listener quebrado');
      });
      return 'salvo';
    });
    expect(result).toBe('salvo');
  });

  it('runs outsideTransaction work on the pool', async () => {
    const { db } = fakeDb();
    const seen = await runInTransaction(db as unknown as DrizzleDB, async () =>
      outsideTransaction(() => db.whoAmI()),
    );
    expect(seen).toBe('pool');
  });
});

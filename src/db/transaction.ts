import { AsyncLocalStorage } from 'node:async_hooks';
import { Logger } from '@nestjs/common';
import type { DrizzleDB } from './database.constants';

/** The transaction object Drizzle hands to db.transaction(...) callbacks. */
export type DrizzleTx = Parameters<Parameters<DrizzleDB['transaction']>[0]>[0];

interface TransactionStore {
  tx: DrizzleTx;
  /** Run once the transaction is committed; dropped if it is rolled back. */
  afterCommit: (() => void)[];
}

const storage = new AsyncLocalStorage<TransactionStore>();
const logger = new Logger('Transaction');

/**
 * Wraps the database so every query uses the transaction open in the current request (see
 * runInTransaction), or the pool when there is none. Services keep using `this.db` as before;
 * their own `this.db.transaction(...)` becomes a savepoint inside the open transaction.
 */
export function transactionAware(db: DrizzleDB): DrizzleDB {
  return new Proxy(db, {
    get(target, property) {
      const source: object = storage.getStore()?.tx ?? target;
      const value: unknown = Reflect.get(source, property, source);
      return typeof value === 'function' ? (value as Function).bind(source) : value;
    },
  });
}

/**
 * Runs `work` in one transaction: every query made through the transaction-aware database
 * (see transactionAware) is saved together, or none is if `work` throws. Inside a transaction
 * already open, `work` simply joins it. The afterCommit callbacks run after the commit.
 */
export async function runInTransaction<T>(db: DrizzleDB, work: () => Promise<T>): Promise<T> {
  if (storage.getStore()) return work();

  const callbacks: (() => void)[] = [];
  const result = await db.transaction((tx) => storage.run({ tx, afterCommit: callbacks }, work));
  for (const callback of callbacks) {
    try {
      callback();
    } catch (error) {
      // The data is already committed: a failing callback must not turn it into an error
      logger.error(
        'Falha ao executar uma ação após o commit',
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
  return result;
}

/**
 * Runs `callback` once the open transaction is committed (never if it is rolled back), or at
 * once when there is none. For side effects that must not see uncommitted data, e.g. events
 * whose listeners write notifications.
 */
export function afterCommit(callback: () => void): void {
  const store = storage.getStore();
  if (store) store.afterCommit.push(callback);
  else callback();
}

/** Runs `work` outside the open transaction, straight on the pool (e.g. fire-and-forget writes). */
export function outsideTransaction<T>(work: () => T): T {
  return storage.exit(work);
}

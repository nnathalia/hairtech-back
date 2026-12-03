/**
 * Size of libuv's thread pool. It must be the first import of main.ts: libuv reads the variable
 * when the pool is first used, and the pool can't grow after that.
 *
 * The native bcrypt (password-hasher.ts) runs on this pool, which Node also uses for DNS
 * lookups and file access. With the default 4 threads, a burst of logins took every thread and
 * the DNS lookups of new database connections waited behind them: in the load test, 20
 * simultaneous logins right after startup had a p95 of ~3.2 s (RF01-NF05 asks for less than
 * 3 s); with 16 threads, ~0.5 s. UV_THREADPOOL_SIZE in the environment still wins.
 */
export const DEFAULT_THREADPOOL_SIZE = '16';

process.env.UV_THREADPOOL_SIZE ??= DEFAULT_THREADPOOL_SIZE;

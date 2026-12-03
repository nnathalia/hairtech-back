import { HttpException, HttpStatus } from '@nestjs/common';
import { compare, hash, hashSync } from 'bcrypt';
import { BCRYPT_ROUNDS } from './password-policy';

/**
 * Most password operations (bcrypt hash or compare) running or waiting at the same time.
 *
 * The native bcrypt runs on libuv's thread pool (4 threads by default), off the thread that
 * serves the other routes, so a login no longer slows every other request down. Each operation
 * still takes ~220 ms of CPU (cost 12), so they queue up when many arrive together: without a
 * cap, a burst of logins from many IPs (which the per-IP limit doesn't stop) would make the
 * queue, and every login's wait, grow without limit. With 32, the last one waits about
 * 32 / 4 × 0.22 s ≈ 1.8 s, inside the RF01-NF05 target (3 s at the 95th percentile).
 */
export const MAX_PENDING_PASSWORD_OPERATIONS = 32;

export const PASSWORD_BUSY_MESSAGE =
  'Muitas operações de senha em andamento. Tente novamente em alguns segundos.';

let pending = 0;

/** Runs a bcrypt operation, or answers 429 at once when too many are already in line. */
export async function limited<T>(operation: () => Promise<T>): Promise<T> {
  if (pending >= MAX_PENDING_PASSWORD_OPERATIONS) {
    throw new HttpException(PASSWORD_BUSY_MESSAGE, HttpStatus.TOO_MANY_REQUESTS);
  }
  pending++;
  try {
    return await operation();
  } finally {
    pending--;
  }
}

/** bcrypt hash of a password, with the project's cost factor. */
export function hashPassword(password: string): Promise<string> {
  return limited(() => hash(password, BCRYPT_ROUNDS));
}

/** Whether the password matches the bcrypt hash. */
export function verifyPassword(password: string, passwordHash: string): Promise<boolean> {
  return limited(() => compare(password, passwordHash));
}

/** Synchronous hash, only for values computed once at startup (e.g. the dummy login hash). */
export function hashPasswordSync(password: string): string {
  return hashSync(password, BCRYPT_ROUNDS);
}

/** Operations running or waiting now (for tests). */
export function pendingPasswordOperations(): number {
  return pending;
}

import { Inject, Injectable } from '@nestjs/common';
import { and, eq, gt, sql } from 'drizzle-orm';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { loginAttempts } from '../db/schema';

/** RN43: after this many failed logins for the same e-mail... */
export const MAX_LOGIN_FAILURES = 5;
/** ...within this many minutes... */
export const LOGIN_FAILURE_WINDOW_MINUTES = 15;
/** ...new attempts are refused for this many minutes, then accepted again by themselves. */
export const LOGIN_BLOCK_MINUTES = 15;

/**
 * Counts failed logins per e-mail and locks it (RN43). All times come from the database
 * clock, and each failure is a single upsert, so concurrent attempts and several instances of
 * the API count correctly.
 */
@Injectable()
export class LoginAttemptService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  /** When the e-mail can try again, or null when it isn't locked. */
  async blockedUntil(email: string): Promise<Date | null> {
    const [row] = await this.db
      .select({ blockedUntil: loginAttempts.blockedUntil })
      .from(loginAttempts)
      .where(and(eq(loginAttempts.email, email), gt(loginAttempts.blockedUntil, sql`now()`)))
      .limit(1);
    return row?.blockedUntil ?? null;
  }

  /**
   * Counts a failed login. A window older than 15 minutes (or a lock that already ended)
   * starts over at 1; the 5th failure in the window locks the e-mail for 15 minutes.
   * Returns when the lock ends, or null when this failure didn't lock it.
   *
   * The window is fixed (it starts at the first failure), not sliding.
   *
   * While a lock is active the row is left untouched (setWhere): failures that passed the
   * lock check before the lock was saved (simultaneous attempts) can't undo or extend it.
   */
  async recordFailure(email: string): Promise<Date | null> {
    // Raw names: inside ON CONFLICT they refer to the row already saved
    const lockEnded =
      'login_attempts.blocked_until is not null and login_attempts.blocked_until <= now()';
    const startOver = sql.raw(
      `(login_attempts.window_start <= now() - interval '${LOGIN_FAILURE_WINDOW_MINUTES} minutes' ` +
        `or (${lockEnded}))`,
    );
    const [row] = await this.db
      .insert(loginAttempts)
      .values({ email, failures: 1 })
      .onConflictDoUpdate({
        target: loginAttempts.email,
        set: {
          failures: sql`case when ${startOver} then 1 else login_attempts.failures + 1 end`,
          windowStart: sql`case when ${startOver} then now() else login_attempts.window_start end`,
          blockedUntil: sql`case when not ${startOver} and login_attempts.failures + 1 >= ${sql.raw(
            String(MAX_LOGIN_FAILURES),
          )} then now() + interval '${sql.raw(String(LOGIN_BLOCK_MINUTES))} minutes' else null end`,
        },
        // An active lock stays as it is (and RETURNING gives nothing back)
        setWhere: sql`login_attempts.blocked_until is null or login_attempts.blocked_until <= now()`,
      })
      .returning({ blockedUntil: loginAttempts.blockedUntil });
    return row?.blockedUntil ?? null;
  }

  /** Forgets the failures of the e-mail (successful login or new password). */
  async clear(email: string): Promise<void> {
    await this.db.delete(loginAttempts).where(eq(loginAttempts.email, email));
  }
}

import { integer, pgTable, timestamp, varchar } from 'drizzle-orm/pg-core';

/**
 * Failed logins per e-mail (RN43), registered or not, so the lock doesn't reveal which e-mails
 * exist. "failures" counts the failures since "window_start"; after 5 within 15 minutes,
 * "blocked_until" holds when new attempts are accepted again. A successful login, or setting
 * the password by first access or reset, deletes the row.
 */
export const loginAttempts = pgTable('login_attempts', {
  email: varchar('email', { length: 160 }).primaryKey(),
  failures: integer('failures').notNull().default(0),
  windowStart: timestamp('window_start', { withTimezone: true }).notNull().defaultNow(),
  blockedUntil: timestamp('blocked_until', { withTimezone: true }),
});

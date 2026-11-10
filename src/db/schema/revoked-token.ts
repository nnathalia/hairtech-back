import { index, pgTable, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from './user';

/**
 * Login tokens ended by logout (one row per device). The JWT guard rejects tokens whose
 * "jti" is here. Rows are only needed until the token would expire anyway, so expired ones
 * are deleted on every logout.
 */
export const revokedTokens = pgTable(
  'revoked_tokens',
  {
    jti: uuid('jti').primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index('revoked_tokens_expires_at_idx').on(t.expiresAt)],
);

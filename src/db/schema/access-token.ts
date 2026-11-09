import { index, pgEnum, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { users } from './user';

export const tokenTypeEnum = pgEnum('token_type', ['FIRST_ACCESS', 'PASSWORD_RESET']);

export const accessTokens = pgTable(
  'access_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: tokenTypeEnum('type').notNull(),
    tokenHash: varchar('token_hash', { length: 255 }).notNull().unique(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
  },
  (t) => [index('access_tokens_user_id_idx').on(t.userId)],
);

export type AccessToken = typeof accessTokens.$inferSelect;
export type TokenType = (typeof tokenTypeEnum.enumValues)[number];

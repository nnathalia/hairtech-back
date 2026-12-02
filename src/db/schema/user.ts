import { boolean, integer, pgEnum, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

export const userRoleEnum = pgEnum('user_role', ['ADMIN', 'RECEPTIONIST', 'PROFESSIONAL']);

/**
 * Tables that reference users with history (appointments, services, payments...) must NOT use
 * onDelete: 'cascade': keep the default (no action) or 'restrict', so deleting a user
 * with history is blocked (UserService.remove answers 409). Use 'cascade' only for data
 * that belongs to the user and has no value without them, like access_tokens.
 */
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 120 }).notNull(),
  email: varchar('email', { length: 160 }).notNull().unique(),
  passwordHash: varchar('password_hash', { length: 255 }).notNull(),
  role: userRoleEnum('role').notNull(),
  active: boolean('active').notNull().default(true),
  // Goes up when the password changes or the user is deactivated. Login tokens carry the
  // version they were issued with, and the JWT guard rejects tokens from an older version.
  sessionVersion: integer('session_version').notNull().default(0),
  // When the user last set their own password (first access, reset or change). null while
  // the first access is pending: only then can an admin resend the first-access link
  passwordSetAt: timestamp('password_set_at', { withTimezone: true }),
});

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type UserRole = (typeof userRoleEnum.enumValues)[number];

import { index, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { userRoleEnum, users } from './user';

/**
 * Audit trail: who did what, when. Written by the API only (AuditService), never edited or
 * deleted through it. Deleting a user keeps their records: user_id becomes null ("set null")
 * and user_name/user_email/user_role keep who it was at the time. Never stores passwords, tokens or
 * request bodies: only which record and which fields changed.
 */
export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    // Null for actions without a known user (e.g. a login with an unknown e-mail)
    userId: uuid('user_id').references(() => users.id, { onDelete: 'set null' }),
    userName: varchar('user_name', { length: 120 }),
    userEmail: varchar('user_email', { length: 160 }),
    // Role at the time of the action; null when there is no user
    userRole: userRoleEnum('user_role'),
    module: varchar('module', { length: 40 }).notNull(),
    action: varchar('action', { length: 40 }).notNull(),
    // The record the action was on (customer, user, appointment...), which `module` tells. No
    // foreign key: it points to different tables and stays when the record is deleted.
    // target_name is its name at the time. Both null when the action has no record (e.g. login).
    targetId: uuid('target_id'),
    targetName: varchar('target_name', { length: 300 }),
    description: text('description').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // GET /audit-logs: newest first, filtered by user, role or module
    index('audit_logs_created_at_idx').on(t.createdAt.desc()),
    index('audit_logs_user_id_idx').on(t.userId),
    index('audit_logs_user_role_idx').on(t.userRole),
    index('audit_logs_module_idx').on(t.module),
    index('audit_logs_target_id_idx').on(t.targetId),
  ],
);

export type AuditLog = typeof auditLogs.$inferSelect;

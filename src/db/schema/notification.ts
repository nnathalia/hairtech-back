import { boolean, index, pgEnum, pgTable, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';
import { users } from './user';

/** How the front-end shows the notification (color and icon). */
export const notificationTypeEnum = pgEnum('notification_type', [
  'INFO',
  'SUCCESS',
  'WARNING',
  'ERROR',
]);

/**
 * Notifications for a user, created by the system when something happens (e.g. an appointment
 * of a professional is booked or canceled). They belong to the user and aren't salon history,
 * so they go away with the user (cascade).
 */
export const notifications = pgTable(
  'notifications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: notificationTypeEnum('type').notNull(),
    title: varchar('title', { length: 120 }).notNull(),
    message: varchar('message', { length: 255 }).notNull(),
    read: boolean('read').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    // A user's notifications, newest first, and the unread count
    index('notifications_user_created_idx').on(t.userId, t.createdAt.desc()),
    index('notifications_user_read_idx').on(t.userId, t.read),
  ],
);

export type Notification = typeof notifications.$inferSelect;
export type NotificationType = (typeof notificationTypeEnum.enumValues)[number];

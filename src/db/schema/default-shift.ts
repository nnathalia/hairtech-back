import { sql } from 'drizzle-orm';
import { check, pgTable, time, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { normalizedName } from '../sql-helpers';

/**
 * Default shifts (e.g. "Integral", 08:00 to 18:00), edited in the settings. Each day of a
 * professional's work schedule points to one until it gets its own hours, so editing a shift
 * changes every day that still uses it. Work schedules reference it with "restrict", so a
 * shift in use can't be deleted (DefaultShiftService.remove answers 409).
 */
export const defaultShifts = pgTable(
  'default_shifts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 80 }).notNull(),
    startTime: time('start_time').notNull(),
    endTime: time('end_time').notNull(),
  },
  (t) => [
    // Unique ignoring case and accents, like the other catalog names
    uniqueIndex('default_shifts_name_unique').on(normalizedName(t.name)),
    check('default_shifts_time_check', sql`${t.endTime} > ${t.startTime}`),
  ],
);

export type DefaultShift = typeof defaultShifts.$inferSelect;

import { sql } from 'drizzle-orm';
import { check, index, pgTable, time, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core';

/**
 * The salon's default shift (RF18): a single row, the parent of its time ranges and the shift
 * every work day follows while it has no time ranges of its own (RN26). The unique index on a
 * constant keeps it to one row. Created the first time the admin sets the ranges.
 */
export const defaultShifts = pgTable(
  'default_shifts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  () => [uniqueIndex('default_shifts_single_row').on(sql`(true)`)],
);

/**
 * The time ranges of the default shift (e.g. 08:00-12:00 and 13:00-18:00 around lunch).
 * Editing them changes every work day that follows the shift.
 *
 * Ranges can't overlap: checked by the API and by the "default_shift_ranges_no_overlap"
 * exclusion constraint (migration 0020); one may start exactly when the previous one ends.
 */
export const defaultShiftRanges = pgTable(
  'default_shift_ranges',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    defaultShiftId: uuid('default_shift_id')
      .notNull()
      .references(() => defaultShifts.id, { onDelete: 'cascade' }),
    startTime: time('start_time').notNull(),
    endTime: time('end_time').notNull(),
  },
  (t) => [
    index('default_shift_ranges_default_shift_id_idx').on(t.defaultShiftId),
    check('default_shift_ranges_time_check', sql`${t.endTime} > ${t.startTime}`),
  ],
);

export type DefaultShiftRange = typeof defaultShiftRanges.$inferSelect;

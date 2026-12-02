import { sql } from 'drizzle-orm';
import { check, pgTable, time, uuid } from 'drizzle-orm/pg-core';

/**
 * The salon's default shift (RF18): a single setting, made of one or more time ranges (e.g.
 * 08:00-12:00 and 13:00-18:00 around lunch). Every row belongs to it, so there is no parent
 * table and no foreign key: a professional's work day follows these ranges while it has no
 * time ranges of its own (RN26), so editing them changes every day that follows the shift.
 *
 * Ranges can't overlap: checked by the API and by the "default_shift_ranges_no_overlap"
 * exclusion constraint (migration 0020); one may start exactly when the previous one ends.
 */
export const defaultShiftRanges = pgTable(
  'default_shift_ranges',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    startTime: time('start_time').notNull(),
    endTime: time('end_time').notNull(),
  },
  (t) => [check('default_shift_ranges_time_check', sql`${t.endTime} > ${t.startTime}`)],
);

export type DefaultShiftRange = typeof defaultShiftRanges.$inferSelect;

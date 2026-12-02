import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgTable,
  primaryKey,
  smallint,
  time,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';
import { defaultShifts } from './default-shift';
import { specialties } from './specialty';
import { users } from './user';

/**
 * The professional profile of a user with role PROFESSIONAL (one per user). It belongs to the
 * user, so it goes away with them (cascade). Tables with history (appointments...) that
 * reference professionals must NOT use cascade, so a professional with history can't be deleted
 * (UserService.remove answers 409).
 */
export const professionals = pgTable('professionals', {
  id: uuid('id').primaryKey().defaultRandom(),
  userId: uuid('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
});

/**
 * Specialties of each professional (one or more, checked by the API). "restrict" keeps a
 * specialty assigned to someone from being deleted (SpecialtyService.remove answers 409).
 */
export const professionalSpecialties = pgTable(
  'professional_specialties',
  {
    professionalId: uuid('professional_id')
      .notNull()
      .references(() => professionals.id, { onDelete: 'cascade' }),
    specialtyId: uuid('specialty_id')
      .notNull()
      .references(() => specialties.id, { onDelete: 'restrict' }),
  },
  (t) => [primaryKey({ columns: [t.professionalId, t.specialtyId] })],
);

/**
 * Work schedule of each professional: one row per day of the week the admin authorized (one or
 * more, checked by the API). day_of_week follows ISO 8601: 1 = Monday ... 7 = Sunday.
 *
 * When the professional registers time ranges for the day (work_time_ranges), the ranges apply
 * instead of the salon's default shift (RN26); without ranges, the day follows the default
 * shift (default_shift_id), including its edits. "restrict" keeps the shift from being deleted
 * while a day follows it.
 */
export const workSchedules = pgTable(
  'work_schedules',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    professionalId: uuid('professional_id')
      .notNull()
      .references(() => professionals.id, { onDelete: 'cascade' }),
    dayOfWeek: smallint('day_of_week').notNull(),
    defaultShiftId: uuid('default_shift_id')
      .notNull()
      .references(() => defaultShifts.id, { onDelete: 'restrict' }),
  },
  (t) => [
    index('work_schedules_default_shift_id_idx').on(t.defaultShiftId),
    unique('work_schedules_professional_day_unique').on(t.professionalId, t.dayOfWeek),
    check('work_schedules_day_check', sql`${t.dayOfWeek} between 1 and 7`),
  ],
);

/**
 * Time ranges a professional registered for one of their work days (RN23/RN24): several per
 * day, e.g. 08:00-12:00 and 13:00-18:00 around lunch. They go away with the day (cascade).
 * Ranges of the same day can't overlap: checked by the API and by the
 * "work_time_ranges_no_overlap" exclusion constraint (migration 0017); one may start exactly
 * when the previous one ends.
 */
export const workTimeRanges = pgTable(
  'work_time_ranges',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    workScheduleId: uuid('work_schedule_id')
      .notNull()
      .references(() => workSchedules.id, { onDelete: 'cascade' }),
    startTime: time('start_time').notNull(),
    endTime: time('end_time').notNull(),
  },
  (t) => [
    index('work_time_ranges_work_schedule_id_idx').on(t.workScheduleId),
    check('work_time_ranges_time_check', sql`${t.endTime} > ${t.startTime}`),
  ],
);

export type Professional = typeof professionals.$inferSelect;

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
 * Work schedule of each professional: one row per day of the week they work (one or more,
 * checked by the API). day_of_week follows ISO 8601: 1 = Monday ... 7 = Sunday.
 *
 * Each day either uses a default shift (default_shift_id set, no hours of its own) or has its
 * own hours (start_time/end_time set, no default shift). Days that use a default shift follow
 * it when it is edited. "restrict" keeps a default shift in use from being deleted.
 */
export const workSchedules = pgTable(
  'work_schedules',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    professionalId: uuid('professional_id')
      .notNull()
      .references(() => professionals.id, { onDelete: 'cascade' }),
    dayOfWeek: smallint('day_of_week').notNull(),
    defaultShiftId: uuid('default_shift_id').references(() => defaultShifts.id, {
      onDelete: 'restrict',
    }),
    startTime: time('start_time'),
    endTime: time('end_time'),
  },
  (t) => [
    unique('work_schedules_professional_day_unique').on(t.professionalId, t.dayOfWeek),
    index('work_schedules_default_shift_id_idx').on(t.defaultShiftId),
    check('work_schedules_day_check', sql`${t.dayOfWeek} between 1 and 7`),
    check(
      'work_schedules_hours_check',
      sql`(${t.defaultShiftId} is not null and ${t.startTime} is null and ${t.endTime} is null)
        or (${t.defaultShiftId} is null and ${t.startTime} is not null and ${t.endTime} is not null
          and ${t.endTime} > ${t.startTime})`,
    ),
  ],
);

export type Professional = typeof professionals.$inferSelect;

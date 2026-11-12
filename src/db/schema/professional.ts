import { sql } from 'drizzle-orm';
import { check, pgTable, primaryKey, smallint, unique, uuid } from 'drizzle-orm/pg-core';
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
 * Days of the week each professional is allowed to work (one or more, checked by the API).
 * day_of_week: 0 = Sunday ... 6 = Saturday, like JavaScript's getDay() and Postgres' DOW.
 */
export const professionalWorkDays = pgTable(
  'professional_work_days',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    professionalId: uuid('professional_id')
      .notNull()
      .references(() => professionals.id, { onDelete: 'cascade' }),
    dayOfWeek: smallint('day_of_week').notNull(),
  },
  (t) => [
    unique('professional_work_days_professional_day_unique').on(t.professionalId, t.dayOfWeek),
    check('professional_work_days_day_check', sql`${t.dayOfWeek} between 0 and 6`),
  ],
);

export type Professional = typeof professionals.$inferSelect;

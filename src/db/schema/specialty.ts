import { pgTable, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { normalizedName } from '../sql-helpers';

/**
 * Professional specialties (e.g. Colorista, Manicure, Barbeiro). Tables that will reference
 * specialties must not use onDelete: 'cascade', so a specialty in use can't be deleted
 * (SpecialtyService.remove answers 409).
 */
export const specialties = pgTable(
  'specialties',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 80 }).notNull(),
    description: varchar('description', { length: 255 }),
  },
  // Unique ignoring case and accents: "Colorista", "colorista" and "Colorísta" are the same name
  (t) => [uniqueIndex('specialties_name_unique').on(normalizedName(t.name))],
);

export type Specialty = typeof specialties.$inferSelect;
export type NewSpecialty = typeof specialties.$inferInsert;

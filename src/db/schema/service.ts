import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  numeric,
  pgTable,
  uniqueIndex,
  uuid,
  varchar,
} from 'drizzle-orm/pg-core';
import { normalizedName } from '../sql-helpers';
import { categories } from './category';
import { specialties } from './specialty';

/**
 * Services the salon offers. Each one belongs to exactly one category and requires exactly
 * one specialty. "restrict" keeps a category or specialty with services from being deleted
 * (CategoryService.remove and SpecialtyService.remove answer 409). Tables that will reference
 * services must not use onDelete: 'cascade' either (ServiceService.remove answers 409).
 */
export const services = pgTable(
  'services',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 120 }).notNull(),
    categoryId: uuid('category_id')
      .notNull()
      .references(() => categories.id, { onDelete: 'restrict' }),
    specialtyId: uuid('specialty_id')
      .notNull()
      .references(() => specialties.id, { onDelete: 'restrict' }),
    durationMinutes: integer('duration_min').notNull(),
    price: numeric('price', { precision: 10, scale: 2, mode: 'number' }).notNull(),
    active: boolean('active').notNull().default(true),
  },
  (t) => [
    // Unique ignoring case and accents: "Corte Masculino" and "corte masculíno" are the same name
    uniqueIndex('services_name_unique').on(normalizedName(t.name)),
    // Filters of GET /services
    index('services_category_id_idx').on(t.categoryId),
    index('services_specialty_id_idx').on(t.specialtyId),
    check('services_duration_min_check', sql`${t.durationMinutes} between 1 and 1440`),
    check('services_price_check', sql`${t.price} >= 0`),
  ],
);

export type Service = typeof services.$inferSelect;
export type NewService = typeof services.$inferInsert;

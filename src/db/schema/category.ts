import { pgTable, uniqueIndex, uuid, varchar } from 'drizzle-orm/pg-core';
import { normalizedName } from '../sql-helpers';

/**
 * Service categories (e.g. Cabelo, Unhas, Barba). Tables that will reference categories
 * (services) must not use onDelete: 'cascade', so a category in use can't be deleted
 * (CategoryService.remove answers 409).
 */
export const categories = pgTable(
  'categories',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    name: varchar('name', { length: 80 }).notNull(),
    description: varchar('description', { length: 255 }),
  },
  // Unique ignoring case and accents: "Cabelo", "cabelo" and "Cábelo" are the same name
  (t) => [uniqueIndex('categories_name_unique').on(normalizedName(t.name))],
);

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;

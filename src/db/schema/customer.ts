import { date, pgTable, text, timestamp, uuid, varchar } from 'drizzle-orm/pg-core';

/**
 * Salon customers. Tables that will reference customers with history (appointments,
 * services...) must not use onDelete: 'cascade', so a customer with history can't be deleted
 * (CustomerService.remove answers 409).
 */
export const customers = pgTable('customers', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: varchar('name', { length: 120 }).notNull(),
  // Digits only (area code + number), e.g. "11987654321"
  phone: varchar('phone', { length: 20 }).notNull().unique(),
  birthDate: date('birth_date', { mode: 'string' }),
  notes: text('notes'),
  // "Cliente desde". Customers registered before this column existed got the date of their
  // first appointment, when it's earlier than the migration (migration 0024)
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export type Customer = typeof customers.$inferSelect;
export type NewCustomer = typeof customers.$inferInsert;

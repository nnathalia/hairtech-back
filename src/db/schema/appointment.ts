import { sql } from 'drizzle-orm';
import {
  check,
  date,
  index,
  integer,
  numeric,
  pgEnum,
  pgTable,
  text,
  time,
  uuid,
} from 'drizzle-orm/pg-core';
import { customers } from './customer';
import { professionals } from './professional';
import { services } from './service';

/**
 * SCHEDULED -> CONFIRMED -> IN_PROGRESS -> COMPLETED. CANCELED comes from SCHEDULED or
 * CONFIRMED; NO_SHOW from CONFIRMED or IN_PROGRESS. COMPLETED, CANCELED and NO_SHOW are final
 * (see appointment-status.ts).
 */
export const appointmentStatusEnum = pgEnum('appointment_status', [
  'SCHEDULED',
  'CONFIRMED',
  'IN_PROGRESS',
  'COMPLETED',
  'CANCELED',
  'NO_SHOW',
]);

/**
 * Appointments are history: they are never deleted (they are canceled instead), and "restrict"
 * keeps a customer, service or professional with appointments from being deleted (their remove
 * methods answer 409). Duration and price are copied from the service when booking, so later
 * changes to the service don't rewrite history.
 *
 * Migration 0011 adds "appointments_no_overlap": two active appointments (not CANCELED or
 * NO_SHOW) of the same professional can't overlap in time, even with concurrent requests.
 */
export const appointments = pgTable(
  'appointments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id, { onDelete: 'restrict' }),
    serviceId: uuid('service_id')
      .notNull()
      .references(() => services.id, { onDelete: 'restrict' }),
    professionalId: uuid('professional_id')
      .notNull()
      .references(() => professionals.id, { onDelete: 'restrict' }),
    date: date('date', { mode: 'string' }).notNull(),
    startTime: time('start_time').notNull(),
    durationMinutes: integer('duration_min').notNull(),
    price: numeric('price', { precision: 10, scale: 2, mode: 'number' }).notNull(),
    status: appointmentStatusEnum('status').notNull().default('SCHEDULED'),
    notes: text('notes'),
  },
  (t) => [
    // Agenda of a professional on a day, and the filters of GET /appointments
    index('appointments_professional_date_idx').on(t.professionalId, t.date),
    index('appointments_customer_id_idx').on(t.customerId),
    index('appointments_date_idx').on(t.date),
    check('appointments_duration_min_check', sql`${t.durationMinutes} between 1 and 1440`),
    check('appointments_price_check', sql`${t.price} >= 0`),
  ],
);

export type Appointment = typeof appointments.$inferSelect;
export type AppointmentStatus = (typeof appointmentStatusEnum.enumValues)[number];

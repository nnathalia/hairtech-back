import type { AppointmentStatus } from '../db/schema';

export const STATUS_LABELS: Record<AppointmentStatus, string> = {
  SCHEDULED: 'Agendado',
  CONFIRMED: 'Confirmado',
  IN_PROGRESS: 'Em andamento',
  COMPLETED: 'Concluído',
  CANCELED: 'Cancelado',
  NO_SHOW: 'Não compareceu',
};

/**
 * Allowed status changes. SCHEDULED -> CONFIRMED -> IN_PROGRESS -> COMPLETED. IN_PROGRESS only
 * from CONFIRMED (RN40); CANCELED before the service starts. COMPLETED, CANCELED and NO_SHOW
 * are final.
 *
 * RN48 (corrections before a final state) is met by the flow itself: until a final status,
 * each profile moves the appointment within what it may do (RN15/RN16). NO_SHOW is final too:
 * decided by the product owner on 2026-11-30, while the RN48 text lists only Completed and
 * Canceled.
 *
 * NO_SHOW comes from CONFIRMED or IN_PROGRESS, but only once the start time has come
 * (AppointmentService.updateStatus checks the time): since the start is automatic, the
 * appointment is usually In progress when the salon finds out the customer didn't come, and
 * before the start time a customer who won't come is a cancellation. Decided by the product
 * owner on 2026-11-30, replacing the RN47 text "uma vez iniciado o atendimento, o não
 * comparecimento deixa de ser possível".
 *
 * CONFIRMED -> IN_PROGRESS is made only by the system, when the start time is reached
 * (AppointmentScheduler, RN40): see AUTOMATIC_STATUSES.
 */
export const STATUS_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  SCHEDULED: ['CONFIRMED', 'CANCELED'],
  CONFIRMED: ['IN_PROGRESS', 'CANCELED', 'NO_SHOW'],
  IN_PROGRESS: ['COMPLETED', 'NO_SHOW'],
  COMPLETED: [],
  CANCELED: [],
  NO_SHOW: [],
};

/**
 * Statuses a professional may set on their own appointments (RN14): they complete the service
 * or record the no-show. They never confirm, cancel or start it (the start is automatic, RN40).
 */
export const PROFESSIONAL_STATUSES: AppointmentStatus[] = ['COMPLETED', 'NO_SHOW'];

/** Statuses only the system sets (RN40): nobody can choose them in PATCH /appointments/:id/status. */
export const AUTOMATIC_STATUSES: AppointmentStatus[] = ['IN_PROGRESS'];

/** Appointments that can still be edited (date, time, service...). */
export const EDITABLE_STATUSES: AppointmentStatus[] = ['SCHEDULED', 'CONFIRMED'];

/** Appointments that hold the professional's time (the others don't block the agenda). */
export const ACTIVE_STATUSES: AppointmentStatus[] = [
  'SCHEDULED',
  'CONFIRMED',
  'IN_PROGRESS',
  'COMPLETED',
];

export function canChangeStatus(from: AppointmentStatus, to: AppointmentStatus): boolean {
  return STATUS_TRANSITIONS[from].includes(to);
}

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
 * RN48: NO_SHOW is final too, and there are no transitions back to an earlier status, not
 * even to correct a mistake. Until a final status, each profile moves the appointment within
 * what it may do (RN15/RN16). Decided by the product owner on 2026-11-30.
 *
 * RN47: NO_SHOW comes from CONFIRMED or IN_PROGRESS, but only once the start time has come
 * (AppointmentService.updateStatus checks the time): since the start is usually automatic, the
 * appointment is often In progress when the salon finds out the customer didn't come, and
 * before the start time a customer who won't come is a cancellation. Decided by the product
 * owner on 2026-11-30.
 *
 * CONFIRMED -> IN_PROGRESS is made by the system when the start time is reached
 * (AppointmentScheduler, RN40), and can also be made by hand on the appointment's day, by any
 * profile, so the service can start early or when the job fails (AppointmentService.updateStatus
 * checks the day). Decided by the product owner on 2026-12-01.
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
 * Statuses a professional may set on their own appointments (RN14): they start the service by
 * hand (besides the automatic start, RN40), complete it or record the no-show. They never
 * confirm or cancel it.
 */
export const PROFESSIONAL_STATUSES: AppointmentStatus[] = ['IN_PROGRESS', 'COMPLETED', 'NO_SHOW'];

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

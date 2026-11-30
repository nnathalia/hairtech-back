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
 * from CONFIRMED (RN40) and NO_SHOW only from CONFIRMED (RN47); CANCELED before the service
 * starts. COMPLETED, CANCELED and NO_SHOW are final.
 *
 * TODO(RN40): CONFIRMED -> IN_PROGRESS must happen automatically when the start time is
 * reached. Until that job exists, ADMIN and RECEPTIONIST still make it by hand.
 */
export const STATUS_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  SCHEDULED: ['CONFIRMED', 'CANCELED'],
  CONFIRMED: ['IN_PROGRESS', 'CANCELED', 'NO_SHOW'],
  IN_PROGRESS: ['COMPLETED'],
  COMPLETED: [],
  CANCELED: [],
  NO_SHOW: [],
};

/**
 * Statuses a professional may set on their own appointments (RN14): they complete the service
 * or record the no-show. They never confirm, cancel or start it (the start is automatic, RN40).
 */
export const PROFESSIONAL_STATUSES: AppointmentStatus[] = ['COMPLETED', 'NO_SHOW'];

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

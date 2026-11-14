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
 * Allowed status changes. SCHEDULED -> CONFIRMED -> IN_PROGRESS -> COMPLETED; CANCELED and
 * NO_SHOW only before the service starts. COMPLETED, CANCELED and NO_SHOW are final.
 */
export const STATUS_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  SCHEDULED: ['CONFIRMED', 'IN_PROGRESS', 'CANCELED', 'NO_SHOW'],
  CONFIRMED: ['IN_PROGRESS', 'CANCELED', 'NO_SHOW'],
  IN_PROGRESS: ['COMPLETED'],
  COMPLETED: [],
  CANCELED: [],
  NO_SHOW: [],
};

/** Statuses a professional may set on their own appointments (they run the service). */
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

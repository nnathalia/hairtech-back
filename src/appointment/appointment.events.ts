import type { AppointmentStatus, UserRole } from '../db/schema';
import type { AppointmentResponseDto } from './dto/appointment-response.dto';

/**
 * Events the appointment module emits (with @nestjs/event-emitter) after a change is saved.
 * Other modules react to them (e.g. notifications) without the appointment module knowing.
 * actorUserId is who made the change, so nobody is notified about their own action. It is null
 * for status changes the system makes by itself (e.g. the automatic start, RN40).
 */
export const AppointmentEvents = {
  CREATED: 'appointment.created',
  UPDATED: 'appointment.updated',
  STATUS_CHANGED: 'appointment.status-changed',
} as const;

export interface AppointmentCreatedEvent {
  appointment: AppointmentResponseDto;
  actorUserId: string;
}

export interface AppointmentUpdatedEvent {
  before: AppointmentResponseDto;
  after: AppointmentResponseDto;
  actorUserId: string;
}

export interface AppointmentStatusChangedEvent {
  appointment: AppointmentResponseDto;
  from: AppointmentStatus;
  to: AppointmentStatus;
  actorUserId: string | null;
  /** Profile of who made the change; null for the system (RN19: staff hear about professionals) */
  actorRole: UserRole | null;
}

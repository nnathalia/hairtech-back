import type { AppointmentStatus } from '../db/schema';
import type { AppointmentResponseDto } from './dto/appointment-response.dto';

/**
 * Events the appointment module emits (with @nestjs/event-emitter) after a change is saved.
 * Other modules react to them (e.g. notifications) without the appointment module knowing.
 * actorUserId is who made the change, so nobody is notified about their own action.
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
  actorUserId: string;
}

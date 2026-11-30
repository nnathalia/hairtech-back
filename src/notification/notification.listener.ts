import { Injectable, Logger } from '@nestjs/common';
import { OnEvent } from '@nestjs/event-emitter';
import {
  AppointmentEvents,
  type AppointmentCreatedEvent,
  type AppointmentStatusChangedEvent,
  type AppointmentUpdatedEvent,
} from '../appointment/appointment.events';
import {
  createdMessages,
  type NotificationDraft,
  statusChangedMessages,
  updatedMessages,
} from './notification-messages';
import { NotificationService } from './notification.service';

/**
 * Turns appointment events into notifications. Runs after the appointment is saved; if creating
 * a notification fails, the error is logged and the appointment is not affected.
 */
@Injectable()
export class NotificationListener {
  private readonly logger = new Logger(NotificationListener.name);

  constructor(private readonly notificationService: NotificationService) {}

  @OnEvent(AppointmentEvents.CREATED)
  onCreated(event: AppointmentCreatedEvent): Promise<void> {
    return this.notify(AppointmentEvents.CREATED, createdMessages(event), event.actorUserId);
  }

  @OnEvent(AppointmentEvents.UPDATED)
  onUpdated(event: AppointmentUpdatedEvent): Promise<void> {
    return this.notify(AppointmentEvents.UPDATED, updatedMessages(event), event.actorUserId);
  }

  @OnEvent(AppointmentEvents.STATUS_CHANGED)
  onStatusChanged(event: AppointmentStatusChangedEvent): Promise<void> {
    return this.notify(
      AppointmentEvents.STATUS_CHANGED,
      statusChangedMessages(event),
      event.actorUserId,
    );
  }

  private async notify(
    eventName: string,
    drafts: NotificationDraft[],
    actorUserId: string | null,
  ): Promise<void> {
    try {
      await this.notificationService.notifyProfessionals(drafts, actorUserId);
    } catch (error) {
      // Only the event name: the drafts carry customer names, which stay out of the logs
      this.logger.error(
        `Não foi possível criar as notificações do evento ${eventName}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}

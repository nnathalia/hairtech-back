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
  staffStatusMessages,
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

  /** The professional hears about the change, and staff about what professionals do (RN19). */
  @OnEvent(AppointmentEvents.STATUS_CHANGED)
  async onStatusChanged(event: AppointmentStatusChangedEvent): Promise<void> {
    await this.notify(
      AppointmentEvents.STATUS_CHANGED,
      statusChangedMessages(event),
      event.actorUserId,
    );
    // Separate try: a failure here doesn't cost the professional their notification, nor the
    // other way around
    await this.run(AppointmentEvents.STATUS_CHANGED, () =>
      this.notificationService.notifyStaff(staffStatusMessages(event), event.actorUserId),
    );
  }

  private notify(
    eventName: string,
    drafts: NotificationDraft[],
    actorUserId: string | null,
  ): Promise<void> {
    return this.run(eventName, () =>
      this.notificationService.notifyProfessionals(drafts, actorUserId),
    );
  }

  private async run(eventName: string, work: () => Promise<void>): Promise<void> {
    try {
      await work();
    } catch (error) {
      // Only the event name: the drafts carry customer names, which stay out of the logs
      this.logger.error(
        `Não foi possível criar as notificações do evento ${eventName}`,
        error instanceof Error ? error.stack : undefined,
      );
    }
  }
}

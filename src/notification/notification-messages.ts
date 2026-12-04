import type {
  AppointmentCreatedEvent,
  AppointmentStatusChangedEvent,
  AppointmentUpdatedEvent,
} from '../appointment/appointment.events';
import type { AppointmentResponseDto } from '../appointment/dto/appointment-response.dto';
import type { NotificationType } from '../db/schema';
import type { FirstAccessMailFailedEvent } from '../mail/account-mail.events';

export const TITLE_MAX_LENGTH = 120;
export const MESSAGE_MAX_LENGTH = 255;

/** A notification to create: for the user behind a professional profile (professional.id). */
export interface NotificationDraft {
  professionalId: string;
  type: NotificationType;
  title: string;
  message: string;
}

/** A notification for every active ADMIN and RECEPTIONIST (the salon's staff), RN19. */
export type StaffNotificationDraft = Omit<NotificationDraft, 'professionalId'>;

/** "2026-11-20" -> "20/11/2026" */
const formatDate = (date: string) => date.split('-').reverse().join('/');

/** "Coloração completa de Mariana Costa, 20/11/2026 às 14:00" */
const describe = (a: AppointmentResponseDto) =>
  `${a.service.name} de ${a.customer.name}, ${formatDate(a.date)} às ${a.startTime}`;

/** Cuts text to the column size, ending with "…" when it doesn't fit. */
export const fit = (text: string, max: number) =>
  text.length <= max ? text : `${text.slice(0, max - 1)}…`;

/** New appointment: tells its professional. */
export function createdMessages({ appointment }: AppointmentCreatedEvent): NotificationDraft[] {
  return [
    {
      professionalId: appointment.professional.id,
      type: 'INFO',
      title: 'Novo agendamento',
      message: `${describe(appointment)}.`,
    },
  ];
}

/**
 * Edited appointment. Another professional: the previous one loses it, the new one gets it.
 * Same professional: new date, time or service, or another customer. Only notes: nothing.
 */
export function updatedMessages({ before, after }: AppointmentUpdatedEvent): NotificationDraft[] {
  if (before.professional.id !== after.professional.id) {
    return [
      {
        professionalId: before.professional.id,
        type: 'WARNING',
        title: 'Agendamento transferido',
        message: `${describe(before)}: passou para outro profissional.`,
      },
      {
        professionalId: after.professional.id,
        type: 'INFO',
        title: 'Novo agendamento',
        message: `${describe(after)}.`,
      },
    ];
  }

  const rescheduled =
    before.date !== after.date ||
    before.startTime !== after.startTime ||
    before.service.id !== after.service.id;
  if (rescheduled) {
    return [
      {
        professionalId: after.professional.id,
        type: 'WARNING',
        title: 'Agendamento remarcado',
        message:
          `${describe(after)} ` +
          `(antes: ${before.service.name}, ${formatDate(before.date)} às ${before.startTime}).`,
      },
    ];
  }

  if (before.customer.id !== after.customer.id) {
    return [
      {
        professionalId: after.professional.id,
        type: 'WARNING',
        title: 'Agendamento alterado',
        message: `${describe(after)}: o cliente mudou (antes: ${before.customer.name}).`,
      },
    ];
  }
  return [];
}

/**
 * New status. The professional hears about confirmations, cancellations and no-shows set by
 * someone else. In progress and completed are set by the professional, so they need no warning.
 */
export function statusChangedMessages({
  appointment,
  to,
}: AppointmentStatusChangedEvent): NotificationDraft[] {
  const byStatus: Partial<Record<typeof to, Pick<NotificationDraft, 'type' | 'title'>>> = {
    CONFIRMED: { type: 'SUCCESS', title: 'Agendamento confirmado' },
    CANCELED: { type: 'ERROR', title: 'Agendamento cancelado' },
    NO_SHOW: { type: 'WARNING', title: 'Cliente não compareceu' },
  };
  const notice = byStatus[to];
  if (!notice) return [];
  return [
    {
      professionalId: appointment.professional.id,
      ...notice,
      message: `${describe(appointment)}.`,
    },
  ];
}

/**
 * RN19: administrators and receptionists hear about what professionals do with their own
 * appointments: a completed service or a no-show. Changes made by staff or by the system
 * (the automatic start) don't notify them.
 */
export function staffStatusMessages({
  appointment,
  to,
  actorRole,
}: AppointmentStatusChangedEvent): StaffNotificationDraft[] {
  if (actorRole !== 'PROFESSIONAL') return [];
  const byStatus: Partial<Record<typeof to, Pick<NotificationDraft, 'type' | 'title'>>> = {
    COMPLETED: { type: 'SUCCESS', title: 'Atendimento concluído' },
    NO_SHOW: { type: 'WARNING', title: 'Cliente não compareceu' },
  };
  const notice = byStatus[to];
  if (!notice) return [];
  return [
    { ...notice, message: `${describe(appointment)}, com ${appointment.professional.name}.` },
  ];
}

/** The first-access link of a new user wasn't e-mailed: every admin is told to resend it. */
export function firstAccessMailFailedMessages({
  user,
}: FirstAccessMailFailedEvent): StaffNotificationDraft[] {
  return [
    {
      type: 'ERROR',
      title: 'E-mail de primeiro acesso não enviado',
      message:
        `Não foi possível enviar o link de primeiro acesso para ${user.name} (${user.email}). ` +
        'Reenvie o link na tela de Usuários.',
    },
  ];
}

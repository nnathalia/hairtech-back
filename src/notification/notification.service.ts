import { Inject, Injectable, NotFoundException } from '@nestjs/common';
import { and, desc, eq, inArray, ne } from 'drizzle-orm';
import { paginationMeta } from '../common/dto/pagination.dto';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { notifications, professionals, users } from '../db/schema';
import {
  type NotificationListResponseDto,
  type NotificationResponseDto,
  toNotificationResponse,
  type ListNotificationsQueryDto,
} from './dto/notification.dto';
import {
  fit,
  MESSAGE_MAX_LENGTH,
  type NotificationDraft,
  type StaffNotificationDraft,
  TITLE_MAX_LENGTH,
} from './notification-messages';

const NOT_FOUND = 'Notificação não encontrada';

/**
 * Notifications of the logged-in user. Every query filters by the user's id, so nobody reads
 * or marks someone else's (404). They are created by the system (NotificationListener) and
 * never deleted (RN46).
 */
@Injectable()
export class NotificationService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  /**
   * Creates the drafts for the users behind the professional profiles who still have the
   * PROFESSIONAL role, skipping whoever made the change (nobody is notified about their own
   * action). actorUserId is null for changes the system makes by itself.
   */
  async notifyProfessionals(
    drafts: NotificationDraft[],
    actorUserId: string | null,
  ): Promise<void> {
    if (!drafts.length) return;
    const owners = await this.db
      .select({ id: professionals.id, userId: professionals.userId, role: users.role })
      .from(professionals)
      .innerJoin(users, eq(professionals.userId, users.id))
      .where(inArray(professionals.id, [...new Set(drafts.map((d) => d.professionalId))]));
    // The profile row stays when the user's role changes: an ex-professional isn't notified
    // about appointments they no longer attend (staff ones come through notifyStaff)
    const userIdOf = new Map(
      owners.filter((row) => row.role === 'PROFESSIONAL').map((row) => [row.id, row.userId]),
    );

    const rows = drafts
      .map((draft) => ({ draft, userId: userIdOf.get(draft.professionalId) }))
      .filter((row): row is { draft: NotificationDraft; userId: string } =>
        Boolean(row.userId && row.userId !== actorUserId),
      )
      .map(({ draft, userId }) => ({
        userId,
        type: draft.type,
        title: fit(draft.title, TITLE_MAX_LENGTH),
        message: fit(draft.message, MESSAGE_MAX_LENGTH),
      }));
    if (rows.length) await this.db.insert(notifications).values(rows);
  }

  /**
   * RN19: creates each draft for every active ADMIN and RECEPTIONIST, skipping whoever made
   * the change. Inactive users get nothing (they can't sign in to read it).
   */
  async notifyStaff(drafts: StaffNotificationDraft[], actorUserId: string | null): Promise<void> {
    if (!drafts.length) return;
    const staff = await this.db
      .select({ id: users.id })
      .from(users)
      .where(
        and(
          inArray(users.role, ['ADMIN', 'RECEPTIONIST']),
          eq(users.active, true),
          actorUserId ? ne(users.id, actorUserId) : undefined,
        ),
      );
    const rows = staff.flatMap(({ id }) =>
      drafts.map((draft) => ({
        userId: id,
        type: draft.type,
        title: fit(draft.title, TITLE_MAX_LENGTH),
        message: fit(draft.message, MESSAGE_MAX_LENGTH),
      })),
    );
    if (rows.length) await this.db.insert(notifications).values(rows);
  }

  /**
   * Creates each draft for every active ADMIN, including whoever made the change: it's how
   * the system warns them about something that needs action (e.g. an e-mail not sent).
   */
  async notifyAdmins(drafts: StaffNotificationDraft[]): Promise<void> {
    if (!drafts.length) return;
    const admins = await this.db
      .select({ id: users.id })
      .from(users)
      .where(and(eq(users.role, 'ADMIN'), eq(users.active, true)));
    const rows = admins.flatMap(({ id }) =>
      drafts.map((draft) => ({
        userId: id,
        type: draft.type,
        title: fit(draft.title, TITLE_MAX_LENGTH),
        message: fit(draft.message, MESSAGE_MAX_LENGTH),
      })),
    );
    if (rows.length) await this.db.insert(notifications).values(rows);
  }

  /** Newest first, with optional read and type filters. */
  async findAll(
    userId: string,
    { read, type, page, limit }: ListNotificationsQueryDto,
  ): Promise<NotificationListResponseDto> {
    const where = and(
      eq(notifications.userId, userId),
      read !== undefined ? eq(notifications.read, read) : undefined,
      type ? eq(notifications.type, type) : undefined,
    );
    const [total, rows] = await Promise.all([
      this.db.$count(notifications, where),
      this.db
        .select()
        .from(notifications)
        .where(where)
        .orderBy(desc(notifications.createdAt), desc(notifications.id))
        .limit(limit)
        .offset((page - 1) * limit),
    ]);
    return { data: rows.map(toNotificationResponse), meta: paginationMeta(page, limit, total) };
  }

  async unreadCount(userId: string): Promise<number> {
    return this.db.$count(
      notifications,
      and(eq(notifications.userId, userId), eq(notifications.read, false)),
    );
  }

  /** Marks one notification as read. Marking an already read one is fine. */
  async markRead(id: string, userId: string): Promise<NotificationResponseDto> {
    const [updated] = await this.db
      .update(notifications)
      .set({ read: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, userId)))
      .returning();
    if (!updated) throw new NotFoundException(NOT_FOUND);
    return toNotificationResponse(updated);
  }

  /** Marks every unread notification of the user as read and returns how many. */
  async markAllRead(userId: string): Promise<number> {
    const updated = await this.db
      .update(notifications)
      .set({ read: true })
      .where(and(eq(notifications.userId, userId), eq(notifications.read, false)))
      .returning({ id: notifications.id });
    return updated.length;
  }
}

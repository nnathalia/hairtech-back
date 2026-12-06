import { BadRequestException, Inject, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, desc, eq, sql } from 'drizzle-orm';
import { paginationMeta } from '../common/dto/pagination.dto';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { auditLogs, users } from '../db/schema';
import type { UserRole } from '../db/schema';
import { normalizeTarget } from './audit-description';
import type { AuditTarget } from './audit.decorator';
import type { AuditLogListResponseDto, ListAuditLogsQueryDto } from './dto/audit-log.dto';

export interface AuditEntry {
  /** Who did it; null when unknown (e.g. a login with an e-mail that isn't registered) */
  userId: string | null;
  /** Used when there is no user, e.g. the e-mail typed in a failed login */
  userEmail?: string;
  module: string;
  action: string;
  /** The record the action was on; omitted when there is none (e.g. a login) */
  target?: AuditTarget;
  /** Readable text for the trail; names the record, never its id (that goes in `target`) */
  description: string;
}

/** Writes and reads the audit trail. Records are never edited or deleted. */
@Injectable()
export class AuditService {
  private readonly logger = new Logger(AuditService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    private readonly config: ConfigService,
  ) {}

  /**
   * Records an entry, keeping the user's name, e-mail and role at the time (they stay if the user
   * is later edited or deleted), in a single INSERT. Runs in the request's transaction when
   * there is one, so a failure rolls back the audited operation; the error is logged and
   * thrown.
   */
  async record(entry: AuditEntry): Promise<void> {
    const typedEmail = entry.userEmail ?? null;
    const userName = entry.userId
      ? sql<string | null>`(select ${users.name} from ${users} where ${users.id} = ${entry.userId})`
      : null;
    const userEmail = entry.userId
      ? sql<
          string | null
        >`coalesce((select ${users.email} from ${users} where ${users.id} = ${entry.userId}), ${typedEmail})`
      : typedEmail;
    const userRole = entry.userId
      ? sql<UserRole | null>`(select ${users.role} from ${users} where ${users.id} = ${entry.userId})`
      : null;
    const target = normalizeTarget(entry.target);
    try {
      await this.db.insert(auditLogs).values({
        userId: entry.userId,
        userName,
        userEmail,
        userRole,
        module: entry.module.slice(0, 40),
        action: entry.action.slice(0, 40),
        targetId: target.id,
        targetName: target.name,
        description: entry.description,
      });
    } catch (error) {
      // Module and action only: the description may name customers
      this.logger.error(
        `Não foi possível registrar a auditoria (${entry.module} / ${entry.action})`,
        error instanceof Error ? error.stack : undefined,
      );
      throw error;
    }
  }

  /** Newest first. Dates are days in the salon's time zone (APP_TIME_ZONE). */
  async findAll(query: ListAuditLogsQueryDto): Promise<AuditLogListResponseDto> {
    const { userId, role, module, action, targetId, dateFrom, dateTo, page, limit } = query;
    if (dateFrom && dateTo && dateFrom > dateTo) {
      throw new BadRequestException('A data inicial não pode ser depois da data final');
    }
    const timeZone = this.config.getOrThrow<string>('APP_TIME_ZONE');
    const localDay = sql`(${auditLogs.createdAt} at time zone ${timeZone})::date`;

    const where = and(
      userId ? eq(auditLogs.userId, userId) : undefined,
      role ? eq(auditLogs.userRole, role) : undefined,
      module ? eq(auditLogs.module, module) : undefined,
      action ? eq(auditLogs.action, action) : undefined,
      targetId ? eq(auditLogs.targetId, targetId) : undefined,
      dateFrom ? sql`${localDay} >= ${dateFrom}::date` : undefined,
      dateTo ? sql`${localDay} <= ${dateTo}::date` : undefined,
    );
    const [total, rows] = await Promise.all([
      this.db.$count(auditLogs, where),
      this.db
        .select()
        .from(auditLogs)
        .where(where)
        .orderBy(desc(auditLogs.createdAt), desc(auditLogs.id))
        .limit(limit)
        .offset((page - 1) * limit),
    ]);

    return {
      data: rows.map((row) => ({
        id: row.id,
        user: { id: row.userId, name: row.userName, email: row.userEmail, role: row.userRole },
        module: row.module,
        action: row.action,
        target: row.targetId || row.targetName ? { id: row.targetId, name: row.targetName } : null,
        description: row.description,
        createdAt: row.createdAt,
      })),
      meta: paginationMeta(page, limit, total),
    };
  }
}

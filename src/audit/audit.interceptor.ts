import {
  CallHandler,
  ExecutionContext,
  Inject,
  Injectable,
  Logger,
  NestInterceptor,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { from, lastValueFrom, Observable } from 'rxjs';
import type { AuthenticatedRequest } from '../auth/types/jwt-payload';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { runInTransaction } from '../db/transaction';
import { describe, normalizeTarget } from './audit-description';
import { collectAuditNotes } from './audit-notes';
import { AUDIT_KEY, type AuditContext, type AuditOptions } from './audit.decorator';
import { AuditService } from './audit.service';

/**
 * Runs every route marked with @Audit in one transaction with its audit entry: the change and
 * the entry are saved together or not at all. If the route fails nothing is recorded; if the
 * entry can't be recorded the change is rolled back and the request fails.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  private readonly logger = new Logger(AuditInterceptor.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly auditService: AuditService,
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const options = this.reflector.get<AuditOptions | undefined>(AUDIT_KEY, context.getHandler());
    if (!options) return next.handle();

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    return from(
      runInTransaction(this.db, async () => {
        // next.handle() is called here so the route runs inside the transaction
        const { result: response, notes } = await collectAuditNotes(() =>
          lastValueFrom(next.handle(), { defaultValue: undefined }),
        );
        const { target, description } = this.describe(
          options,
          { params: (request.params ?? {}) as Record<string, string>, response },
          request.body,
          notes,
        );
        await this.auditService.record({
          userId: request.user?.sub ?? null,
          module: options.module,
          action: options.action,
          target,
          description,
        });
        return response;
      }),
    );
  }

  /**
   * A bug in a description must not undo a change that worked: it falls back to the route's
   * record id and is logged.
   */
  private describe(
    options: AuditOptions,
    context: AuditContext,
    body: unknown,
    notes: string[],
  ): ReturnType<typeof describe> {
    try {
      return describe(options, context, body, notes);
    } catch (error) {
      this.logger.error(
        `Não foi possível descrever a auditoria (${options.module} / ${options.action})`,
        error instanceof Error ? error.stack : undefined,
      );
      return {
        target: normalizeTarget({ id: context.params.id ?? null, name: null }),
        description: `${options.action}.`,
      };
    }
  }
}

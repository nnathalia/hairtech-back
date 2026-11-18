import { CallHandler, ExecutionContext, Injectable, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { Observable, tap } from 'rxjs';
import type { AuthenticatedRequest } from '../auth/types/jwt-payload';
import { describe } from './audit-description';
import { AUDIT_KEY, type AuditOptions } from './audit.decorator';
import { AuditService } from './audit.service';

/**
 * Records every route marked with @Audit in the audit trail, after it succeeds (failed
 * requests change nothing, so they aren't recorded). Runs without delaying the response.
 */
@Injectable()
export class AuditInterceptor implements NestInterceptor {
  constructor(
    private readonly reflector: Reflector,
    private readonly auditService: AuditService,
  ) {}

  intercept(context: ExecutionContext, next: CallHandler): Observable<unknown> {
    const options = this.reflector.get<AuditOptions | undefined>(AUDIT_KEY, context.getHandler());
    if (!options) return next.handle();

    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    return next.handle().pipe(
      tap((response: unknown) => {
        // record() logs its own failures; the catch only guards against an unhandled rejection
        this.auditService
          .record({
            userId: request.user?.sub ?? null,
            module: options.module,
            action: options.action,
            description: describe(
              options,
              { params: (request.params ?? {}) as Record<string, string>, response },
              request.body,
            ),
          })
          .catch(() => undefined);
      }),
    );
  }
}

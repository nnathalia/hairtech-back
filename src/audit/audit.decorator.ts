import { SetMetadata } from '@nestjs/common';

export const AUDIT_KEY = 'audit';

/** What the request did to the record, which decides how the description is written. */
export type AuditKind = 'create' | 'update' | 'delete' | 'status';

export interface AuditContext {
  /** Route params (e.g. id) */
  params: Record<string, string>;
  /** Response body (the saved record), undefined for 204 responses */
  response: unknown;
}

export interface AuditOptions {
  /** Module name shown in the audit trail, e.g. "Clientes" (up to 40 characters) */
  module: string;
  /** Action name, e.g. "Criar" (up to 40 characters) */
  action: string;
  kind: AuditKind;
  /** How to name the record; by default its "name" (or "user.name") and id */
  target?: (context: AuditContext) => string | undefined;
  /** kind "status": how to show the new status (e.g. CANCELED -> Cancelado) */
  statusLabel?: (status: string) => string;
}

/**
 * Runs the route in one transaction with its audit entry (see AuditInterceptor): if the entry
 * can't be recorded, the change is rolled back. Only the record and the names of the changed
 * fields are written, never values, passwords or tokens.
 */
export const Audit = (options: AuditOptions) => SetMetadata(AUDIT_KEY, options);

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

/** The record an action was on: its id (a UUID) and its name at the time. */
export interface AuditTarget {
  id: string | null;
  name: string | null;
}

export interface AuditOptions {
  /** Module name shown in the audit trail, e.g. "Clientes" (up to 40 characters) */
  module: string;
  /** Action name, e.g. "Criar" (up to 40 characters) */
  action: string;
  kind: AuditKind;
  /**
   * Which record the action was on; by default the response's id and "name" (or the "user"
   * inside it), or the route id. The name also starts the description.
   */
  target?: (context: AuditContext) => AuditTarget | undefined;
  /** kind "status": how to show the new status (e.g. CANCELED -> Cancelado) */
  statusLabel?: (status: string) => string;
  /**
   * The sentence to write in place of the one `kind` builds, for actions that aren't a plain
   * create/update/delete (e.g. "Reenviou o link de primeiro acesso.")
   */
  summary?: string;
}

/**
 * Runs the route in one transaction with its audit entry (see AuditInterceptor): if the entry
 * can't be recorded, the change is rolled back. Only the record and the names of the changed
 * fields are written, never values, passwords or tokens.
 */
export const Audit = (options: AuditOptions) => SetMetadata(AUDIT_KEY, options);

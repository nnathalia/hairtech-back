import { FIELD_LABELS } from '../common/field-labels';
import type { AuditContext, AuditOptions } from './audit.decorator';

const DESCRIPTION_MAX_LENGTH = 1000;

type Named = { id?: unknown; name?: unknown; user?: { id?: unknown; name?: unknown } };

/** "Mariana Costa (2b7e...)" from the saved record, or "ID 2b7e..." when there is no name. */
export function defaultTarget({ params, response }: AuditContext): string | undefined {
  const record = (response ?? {}) as Named;
  const source = record.user ?? record;
  const id = typeof source.id === 'string' ? source.id : params.id;
  const name = typeof source.name === 'string' ? source.name : undefined;
  if (name && id) return `${name} (${id})`;
  return id ? `ID ${id}` : name;
}

/**
 * Names (in Portuguese) of the fields sent in the body, never their values. Only known fields
 * are listed, so text typed by the client can't end up in the audit trail.
 */
export function changedFields(body: unknown): string[] {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return [];
  return Object.keys(body)
    .filter((key) => key in FIELD_LABELS)
    .map((key) => FIELD_LABELS[key]);
}

/**
 * The audit description of a successful request. `notes` are the details the route added with
 * addAuditNote (e.g. "perfil: Recepcionista → Profissional"), appended at the end.
 */
export function describe(
  options: AuditOptions,
  context: AuditContext,
  body: unknown,
  notes: readonly string[] = [],
): string {
  const target = (options.target ?? defaultTarget)(context) ?? 'registro';
  let description = target;
  if (options.kind === 'update') {
    const fields = changedFields(body);
    if (fields.length) description += ` — campos: ${[...new Set(fields)].join(', ')}`;
  } else if (options.kind === 'status') {
    const status = (context.response as { status?: unknown } | undefined)?.status;
    if (typeof status === 'string') {
      description += ` — novo status: ${options.statusLabel?.(status) ?? status}`;
    }
  }
  for (const note of notes) description += ` — ${note}`;
  return description.length <= DESCRIPTION_MAX_LENGTH
    ? description
    : `${description.slice(0, DESCRIPTION_MAX_LENGTH - 1)}…`;
}

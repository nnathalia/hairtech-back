import { FIELD_LABELS } from '../common/field-labels';
import type { AuditContext, AuditOptions, AuditTarget } from './audit.decorator';

const DESCRIPTION_MAX_LENGTH = 1000;
const TARGET_NAME_MAX_LENGTH = 300;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type Named = { id?: unknown; name?: unknown; user?: { id?: unknown; name?: unknown } };

/** The saved record's id and "name" (or "user.name"); the route id when there is no response. */
export function defaultTarget({ params, response }: AuditContext): AuditTarget {
  const record = (response ?? {}) as Named;
  const source = record.user ?? record;
  return {
    id: typeof source.id === 'string' ? source.id : (params.id ?? null),
    name: typeof source.name === 'string' ? source.name : null,
  };
}

/**
 * Only a UUID is kept as the id (the column is a uuid: anything else would fail the INSERT and
 * undo the request), and the name is cut to the column's size.
 */
export function normalizeTarget(target: AuditTarget | undefined): AuditTarget {
  const id = target?.id && UUID.test(target.id) ? target.id.toLowerCase() : null;
  const name = target?.name?.trim() || null;
  return {
    id,
    name:
      name && name.length > TARGET_NAME_MAX_LENGTH
        ? `${name.slice(0, TARGET_NAME_MAX_LENGTH - 1)}…`
        : name,
  };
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

/** "telefone", "telefone e observações", "telefone, observações e senha" */
export function joinFields(labels: readonly string[]): string {
  const words = labels.map((label) => label.charAt(0).toLowerCase() + label.slice(1));
  if (words.length <= 1) return words.join('');
  return `${words.slice(0, -1).join(', ')} e ${words[words.length - 1]}`;
}

/** The main sentence, e.g. `Alterou telefone e observações de "Mariana Costa".` */
function sentence(options: AuditOptions, context: AuditContext, body: unknown, name: string) {
  if (options.summary) return options.summary;
  const record = name ? `"${name}"` : 'um registro';
  switch (options.kind) {
    case 'create':
      return `Cadastrou ${record}.`;
    case 'delete':
      return `Excluiu ${record}.`;
    case 'status': {
      const status = (context.response as { status?: unknown } | undefined)?.status;
      return typeof status === 'string'
        ? `Alterou o status de ${record} para ${options.statusLabel?.(status) ?? status}.`
        : `Alterou o status de ${record}.`;
    }
    case 'update': {
      const fields = [...new Set(changedFields(body))];
      return fields.length ? `Alterou ${joinFields(fields)} de ${record}.` : `Editou ${record}.`;
    }
  }
}

/**
 * The audit entry of a successful request: the record it was on and a description written as
 * sentences, naming the record in quotes (never by its id, which goes in `target`). `notes` are
 * the sentences the route added with addAuditNote (e.g. "Perfil mudou de Recepcionista para
 * Profissional."), appended at the end.
 */
export function describe(
  options: AuditOptions,
  context: AuditContext,
  body: unknown,
  notes: readonly string[] = [],
): { target: AuditTarget; description: string } {
  const target = normalizeTarget((options.target ?? defaultTarget)(context));
  const description = [sentence(options, context, body, target.name ?? ''), ...notes].join(' ');
  return {
    target,
    description:
      description.length <= DESCRIPTION_MAX_LENGTH
        ? description
        : `${description.slice(0, DESCRIPTION_MAX_LENGTH - 1)}…`,
  };
}

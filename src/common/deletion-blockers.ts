/** Records of one kind that keep something from being deleted (RN34). */
export interface DeletionBlocker {
  count: number;
  /** "agendamento" / "agendamentos" */
  singular: string;
  plural: string;
  /** Names to show (when the records have one), up to NAMES_SHOWN of them. */
  names?: string[];
}

/** How many names each kind lists before "e mais N". */
export const NAMES_SHOWN = 5;

/**
 * The 409 message of a blocked deletion, telling which records block it (RN34):
 * "Não é possível excluir esta especialidade porque existem registros vinculados:
 * 2 serviços (Coloração completa, Mechas) e 1 profissional (Kenji Kishimoto)."
 * Kinds with no records are left out; with none at all, a generic message is returned.
 */
export function deletionBlockedMessage(subject: string, blockers: DeletionBlocker[]): string {
  const parts = blockers.filter((b) => b.count > 0).map(describeBlocker);
  if (!parts.length) {
    return `Não é possível excluir ${subject} porque existem registros vinculados.`;
  }
  return `Não é possível excluir ${subject} porque existem registros vinculados: ${joinPt(parts)}.`;
}

function describeBlocker({ count, singular, plural, names }: DeletionBlocker): string {
  const text = `${count} ${count === 1 ? singular : plural}`;
  if (!names?.length) return text;
  const shown = names.slice(0, NAMES_SHOWN);
  const more = count - shown.length;
  return `${text} (${shown.join(', ')}${more > 0 ? ` e mais ${more}` : ''})`;
}

/** ["a"] -> "a"; ["a", "b"] -> "a e b"; ["a", "b", "c"] -> "a, b e c" */
function joinPt(parts: string[]): string {
  return parts.length === 1
    ? parts[0]
    : `${parts.slice(0, -1).join(', ')} e ${parts[parts.length - 1]}`;
}

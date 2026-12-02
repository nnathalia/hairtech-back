import { AsyncLocalStorage } from 'node:async_hooks';

const storage = new AsyncLocalStorage<string[]>();

/**
 * Runs `work` collecting the notes the route adds with addAuditNote (see AuditInterceptor),
 * and returns them with the result.
 */
export async function collectAuditNotes<T>(
  work: () => Promise<T>,
): Promise<{ result: T; notes: string[] }> {
  const notes: string[] = [];
  const result = await storage.run(notes, work);
  return { result, notes };
}

/**
 * Adds a detail to the audit entry of the current request, for what the request alone doesn't
 * tell (e.g. the value a field had before). Only text the API writes: never values typed by the
 * client, passwords or tokens. Ignored outside a route marked with @Audit.
 */
export function addAuditNote(note: string): void {
  storage.getStore()?.push(note);
}

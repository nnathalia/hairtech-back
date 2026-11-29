// Postgres error codes: https://www.postgresql.org/docs/current/errcodes-appendix.html
const FOREIGN_KEY_VIOLATION = '23503';
const UNIQUE_VIOLATION = '23505';
const EXCLUSION_VIOLATION = '23P01';
const CHECK_VIOLATION = '23514';

/** A field of the Postgres error, whether it came straight from "pg" or wrapped by Drizzle (in "cause"). */
function pgErrorField(error: unknown, field: 'code' | 'constraint'): string | undefined {
  for (let current: unknown = error; current; current = (current as { cause?: unknown }).cause) {
    const value = (current as Record<string, unknown>)[field];
    if (typeof value === 'string') return value;
  }
  return undefined;
}

const pgErrorCode = (error: unknown) => pgErrorField(error, 'code');

/** Name of the constraint the error is about (e.g. "users_email_unique"), when Postgres gives one. */
export function pgConstraint(error: unknown): string | undefined {
  return pgErrorField(error, 'constraint');
}

/** True when a row can't be deleted because other rows still reference it. */
export function isForeignKeyViolation(error: unknown): boolean {
  return pgErrorCode(error) === FOREIGN_KEY_VIOLATION;
}

/** True when an insert or update hits a unique constraint (e.g. an e-mail already in use). */
export function isUniqueViolation(error: unknown): boolean {
  return pgErrorCode(error) === UNIQUE_VIOLATION;
}

/** True when a row breaks an exclusion constraint (e.g. overlapping appointments). */
export function isExclusionViolation(error: unknown): boolean {
  return pgErrorCode(error) === EXCLUSION_VIOLATION;
}

/** True when a row breaks a CHECK constraint (e.g. a shift ending before it starts). */
export function isCheckViolation(error: unknown): boolean {
  return pgErrorCode(error) === CHECK_VIOLATION;
}

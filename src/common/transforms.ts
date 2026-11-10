/** class-transformer: trims strings and leaves other values untouched. */
export const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** Optional text fields: an empty string is stored as null. */
export const emptyToNull = <T extends string | null | undefined>(value: T): T | null =>
  value === '' ? null : value;

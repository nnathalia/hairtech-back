/** class-transformer: trims strings and leaves other values untouched. */
export const trimString = ({ value }: { value: unknown }): unknown =>
  typeof value === 'string' ? value.trim() : value;

/** Optional text fields: an empty string is stored as null. */
export const emptyToNull = <T extends string | null | undefined>(value: T): T | null =>
  value === '' ? null : value;

/** Query strings arrive as text: "true"/"false" become booleans, anything else fails validation. */
export const queryBoolean = ({ value }: { value: unknown }): unknown =>
  value === 'true' ? true : value === 'false' ? false : value;

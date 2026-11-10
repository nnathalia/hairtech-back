import { sql } from 'drizzle-orm';
import type { AnyColumn, SQL } from 'drizzle-orm';

/** Escapes LIKE wildcards so a search for "50%" looks for the text "50%". */
export const escapeLike = (text: string): string => text.replace(/[\\%_]/g, '\\$&');

/**
 * Column contains the text, ignoring case and accents ("joao" finds "João").
 * Needs the unaccent extension (migration 0003).
 */
export const containsIgnoringAccents = (column: AnyColumn, text: string): SQL =>
  sql`unaccent(${column}) ilike unaccent(${`%${escapeLike(text)}%`})`;


/**
 * Days of the week. The API sends and receives the names (MONDAY ... SUNDAY); the database
 * stores the ISO 8601 number (1 = Monday ... 7 = Sunday) in a smallint.
 */
export const WEEK_DAYS = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
] as const;

export type WeekDay = (typeof WEEK_DAYS)[number];

/** Names shown to the user (pt-BR): full and short. */
export const WEEK_DAY_LABELS: Record<WeekDay, { name: string; shortName: string }> = {
  MONDAY: { name: 'Segunda-feira', shortName: 'Seg' },
  TUESDAY: { name: 'Terça-feira', shortName: 'Ter' },
  WEDNESDAY: { name: 'Quarta-feira', shortName: 'Qua' },
  THURSDAY: { name: 'Quinta-feira', shortName: 'Qui' },
  FRIDAY: { name: 'Sexta-feira', shortName: 'Sex' },
  SATURDAY: { name: 'Sábado', shortName: 'Sáb' },
  SUNDAY: { name: 'Domingo', shortName: 'Dom' },
};

/** ISO 8601 number of the day: MONDAY -> 1 ... SUNDAY -> 7. */
export function weekDayNumber(day: WeekDay): number {
  return WEEK_DAYS.indexOf(day) + 1;
}

/** Name of an ISO 8601 day number: 1 -> MONDAY ... 7 -> SUNDAY. */
export function weekDayName(isoDay: number): WeekDay {
  const day = WEEK_DAYS[isoDay - 1];
  if (!day) throw new RangeError(`Invalid ISO day of week: ${isoDay}`);
  return day;
}

/** ISO 8601 day of the week of a YYYY-MM-DD date: 1 = Monday ... 7 = Sunday. */
export function isoDayOfWeek(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay() || 7;
}

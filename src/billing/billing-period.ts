/** Longest period a billing query accepts (a leap year). */
export const MAX_PERIOD_DAYS = 366;

const DAY_MS = 24 * 60 * 60 * 1000;
const toTime = (date: string) => Date.parse(`${date}T00:00:00Z`);
const toDate = (time: number) => new Date(time).toISOString().slice(0, 10);

/** "2026-05-01" + 6 -> "2026-05-07". */
export const addDays = (date: string, days: number) => toDate(toTime(date) + days * DAY_MS);

/** Days from dateFrom to dateTo, both included ("2026-05-01".."2026-05-31" -> 31). */
export const daysInPeriod = (dateFrom: string, dateTo: string) =>
  Math.round((toTime(dateTo) - toTime(dateFrom)) / DAY_MS) + 1;

export interface Period {
  dateFrom: string;
  dateTo: string;
}

/** Whether the period is one whole calendar month (1st to the last day of the same month). */
export function isWholeMonth({ dateFrom, dateTo }: Period): boolean {
  return (
    dateFrom.endsWith('-01') &&
    dateFrom.slice(0, 7) === dateTo.slice(0, 7) &&
    addDays(dateTo, 1).endsWith('-01')
  );
}

/**
 * The period the figures are compared with: the previous calendar month when the period is a
 * whole month (May -> April), otherwise the same number of days right before it.
 */
export function previousPeriod(period: Period): Period {
  if (isWholeMonth(period)) {
    const dateTo = addDays(period.dateFrom, -1);
    return { dateFrom: `${dateTo.slice(0, 7)}-01`, dateTo };
  }
  const days = daysInPeriod(period.dateFrom, period.dateTo);
  return { dateFrom: addDays(period.dateFrom, -days), dateTo: addDays(period.dateFrom, -1) };
}

/**
 * The weeks of the period: blocks of 7 days counted from its first day ("Sem 1" = days 1 to 7),
 * the last one cut at the end of the period.
 */
export function periodWeeks({ dateFrom, dateTo }: Period): (Period & { label: string })[] {
  const weeks: (Period & { label: string })[] = [];
  for (let start = dateFrom, n = 1; start <= dateTo; start = addDays(start, 7), n++) {
    const end = addDays(start, 6);
    weeks.push({ label: `Sem ${n}`, dateFrom: start, dateTo: end < dateTo ? end : dateTo });
  }
  return weeks;
}

/** Money with 2 decimals, avoiding float noise (0.1 + 0.2 -> 0.3). */
export const roundMoney = (value: number) => Math.round(value * 100) / 100;

/** Percentage with 1 decimal (5.2941 -> 5.3). */
export const roundPercent = (value: number) => Math.round(value * 10) / 10;

/** Change from `previous` to `current` in percent, or null when there is nothing to compare. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return roundPercent(((current - previous) / previous) * 100);
}

/** `part` as a percentage of `whole` (0 when the whole is 0). */
export const share = (part: number, whole: number) =>
  whole === 0 ? 0 : roundPercent((part / whole) * 100);

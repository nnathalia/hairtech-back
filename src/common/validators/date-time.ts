import { ValidateBy } from 'class-validator';

/** True for a real calendar date in YYYY-MM-DD (rejects 2026-02-30, 2026-13-01...). */
export function isCalendarDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

/** True for a time of day in HH:MM, 24-hour (00:00 to 23:59). */
export function isTimeOfDay(value: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/** Day of the week of a YYYY-MM-DD date: 0 = Sunday ... 6 = Saturday. */
export function dayOfWeek(date: string): number {
  return new Date(`${date}T00:00:00Z`).getUTCDay();
}

/** A date in YYYY-MM-DD. */
export function IsCalendarDate(message: string): PropertyDecorator {
  return ValidateBy(
    {
      name: 'isCalendarDate',
      validator: {
        validate: (value: unknown) => typeof value === 'string' && isCalendarDate(value),
      },
    },
    { message },
  );
}

/** A time of day in HH:MM, 24-hour. */
export function IsTimeOfDay(message: string): PropertyDecorator {
  return ValidateBy(
    {
      name: 'isTimeOfDay',
      validator: { validate: (value: unknown) => typeof value === 'string' && isTimeOfDay(value) },
    },
    { message },
  );
}

/**
 * Date (YYYY-MM-DD) and time (HH:MM) right now in the given IANA time zone, e.g.
 * "America/Sao_Paulo". The salon's clock, whatever the server's own time zone is.
 */
export function localDateTime(timeZone: string, now = new Date()): { date: string; time: string } {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((part) => [part.type, part.value]),
  );
  return {
    date: `${parts.year}-${parts.month}-${parts.day}`,
    time: `${parts.hour}:${parts.minute}`,
  };
}

/** True when the IANA time zone name is valid (e.g. "America/Sao_Paulo"). */
export function isValidTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat('en-US', { timeZone });
    return true;
  } catch {
    return false;
  }
}

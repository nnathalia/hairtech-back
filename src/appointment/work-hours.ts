/** A time range of a work day, "HH:MM" or "HH:MM:SS" (end after start, same day). */
export interface TimeRange {
  start: string;
  end: string;
}

/** Interval between the available times offered for booking (RN37). */
export const SLOT_STEP_MINUTES = 30;

/** "08:30" or "08:30:00" -> minutes since midnight (510). */
export function minutesOfDay(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/** 510 -> "08:30". */
export function timeOfDay(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

/**
 * True when an appointment starting at `startTime` and lasting `durationMinutes` fits entirely
 * inside the professional's hours for that day (from `workStart` to `workEnd`). It may end
 * exactly when the work day ends. Appointments that would cross midnight never fit, since work
 * days end on the same day they start.
 */
export function fitsWorkHours(
  startTime: string,
  durationMinutes: number,
  workStart: string,
  workEnd: string,
): boolean {
  const start = minutesOfDay(startTime);
  return start >= minutesOfDay(workStart) && start + durationMinutes <= minutesOfDay(workEnd);
}

/**
 * RN29: the appointment must fit entirely inside ONE of the day's ranges. With 08:00-12:00 and
 * 13:00-18:00, a 2-hour appointment at 11:00 doesn't fit, even though both ranges are work time.
 */
export function fitsAnyRange(
  startTime: string,
  durationMinutes: number,
  ranges: readonly TimeRange[],
): boolean {
  return ranges.some((range) => fitsWorkHours(startTime, durationMinutes, range.start, range.end));
}

/** The ranges sorted by start. */
export function sortRanges<T extends TimeRange>(ranges: readonly T[]): T[] {
  return [...ranges].sort((a, b) => minutesOfDay(a.start) - minutesOfDay(b.start));
}

/**
 * The first two ranges that overlap (RN24), or undefined when none do. A range may start
 * exactly when the previous one ends.
 */
export function findOverlap<T extends TimeRange>(ranges: readonly T[]): [T, T] | undefined {
  const sorted = sortRanges(ranges);
  for (let i = 1; i < sorted.length; i++) {
    if (minutesOfDay(sorted[i].start) < minutesOfDay(sorted[i - 1].end)) {
      return [sorted[i - 1], sorted[i]];
    }
  }
  return undefined;
}

/** "08:00 às 12:00, 13:00 às 18:00", for messages. */
export function describeRanges(ranges: readonly TimeRange[]): string {
  return sortRanges(ranges)
    .map((range) => `${range.start.slice(0, 5)} às ${range.end.slice(0, 5)}`)
    .join(', ');
}

/**
 * RN37: the start times offered for booking, every 30 minutes counted from the start of each
 * range (08:00, 08:30... and 13:00, 13:30... for 08:00-12:00 and 13:00-18:00), keeping only
 * those where an appointment of `durationMinutes` ends inside the same range. Sorted, no repeats.
 */
export function candidateSlots(
  ranges: readonly TimeRange[],
  durationMinutes: number,
  stepMinutes = SLOT_STEP_MINUTES,
): string[] {
  const starts = new Set<number>();
  for (const range of ranges) {
    const end = minutesOfDay(range.end);
    for (
      let start = minutesOfDay(range.start);
      start + durationMinutes <= end;
      start += stepMinutes
    ) {
      starts.add(start);
    }
  }
  return [...starts].sort((a, b) => a - b).map(timeOfDay);
}

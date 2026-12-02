import { and, asc, eq } from 'drizzle-orm';
import type { TimeRange } from '../appointment/work-hours';
import type { DrizzleDB } from '../db/database.constants';
import { workSchedules, workTimeRanges } from '../db/schema';
import { loadDefaultShiftRanges } from '../default-shift/default-shift-ranges';

type Reader = Pick<DrizzleDB, 'select'>;

export interface WorkDayHours {
  /** The work_schedules row of the day */
  workScheduleId: string;
  /** The hours that apply: the ranges the professional registered, or else the default shift (RN26) */
  ranges: TimeRange[];
  /** True when `ranges` are the professional's own ranges */
  custom: boolean;
  /** The ranges of the salon's default shift, used when the day has none of its own */
  defaultRanges: TimeRange[];
}

/**
 * The hours of a professional on an ISO day of the week (1 = Monday ... 7 = Sunday), or null
 * when the admin didn't authorize that day.
 */
export async function workDayHours(
  db: Reader,
  professionalId: string,
  isoDay: number,
): Promise<WorkDayHours | null> {
  const [day] = await db
    .select({ id: workSchedules.id })
    .from(workSchedules)
    .where(
      and(eq(workSchedules.professionalId, professionalId), eq(workSchedules.dayOfWeek, isoDay)),
    )
    .limit(1);
  if (!day) return null;

  // One after the other: db may be a transaction, which runs a single query at a time
  const own = await db
    .select({ start: workTimeRanges.startTime, end: workTimeRanges.endTime })
    .from(workTimeRanges)
    .where(eq(workTimeRanges.workScheduleId, day.id))
    .orderBy(asc(workTimeRanges.startTime));
  const defaultRanges = await loadDefaultShiftRanges(db);

  return {
    workScheduleId: day.id,
    ranges: own.length ? own : defaultRanges,
    custom: own.length > 0,
    defaultRanges,
  };
}

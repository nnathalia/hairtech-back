import { and, asc, eq } from 'drizzle-orm';
import type { TimeRange } from '../appointment/work-hours';
import type { DrizzleDB } from '../db/database.constants';
import { defaultShifts, workSchedules, workTimeRanges } from '../db/schema';

type Reader = Pick<DrizzleDB, 'select'>;

export interface WorkDayHours {
  /** The work_schedules row of the day */
  workScheduleId: string;
  /** The hours that apply: the ranges the professional registered, or else the shift (RN26) */
  ranges: TimeRange[];
  /** True when `ranges` are the professional's own ranges */
  custom: boolean;
  /** The day's default shift, used when it has no ranges */
  shift: TimeRange & { id: string; name: string };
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
    .select({
      id: workSchedules.id,
      shiftId: defaultShifts.id,
      shiftName: defaultShifts.name,
      shiftStart: defaultShifts.startTime,
      shiftEnd: defaultShifts.endTime,
    })
    .from(workSchedules)
    .innerJoin(defaultShifts, eq(workSchedules.defaultShiftId, defaultShifts.id))
    .where(
      and(eq(workSchedules.professionalId, professionalId), eq(workSchedules.dayOfWeek, isoDay)),
    )
    .limit(1);
  if (!day) return null;

  const own = await db
    .select({ start: workTimeRanges.startTime, end: workTimeRanges.endTime })
    .from(workTimeRanges)
    .where(eq(workTimeRanges.workScheduleId, day.id))
    .orderBy(asc(workTimeRanges.startTime));

  const shift = { id: day.shiftId, name: day.shiftName, start: day.shiftStart, end: day.shiftEnd };
  return {
    workScheduleId: day.id,
    ranges: own.length ? own : [{ start: shift.start, end: shift.end }],
    custom: own.length > 0,
    shift,
  };
}

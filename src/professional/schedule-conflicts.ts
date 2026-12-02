import { ConflictException } from '@nestjs/common';
import { and, asc, eq, inArray, or, sql, type SQL } from 'drizzle-orm';
import { EDITABLE_STATUSES } from '../appointment/appointment-status';
import { minutesOfDay, type TimeRange } from '../appointment/work-hours';
import type { DrizzleDB } from '../db/database.constants';
import { appointments, workSchedules, workTimeRanges } from '../db/schema';

type Reader = Pick<DrizzleDB, 'select'>;

export interface ScheduleChange {
  /** Which work schedule days change (e.g. the days a professional leaves); all when omitted. */
  days?: SQL;
  /**
   * New ranges of the default shift. They only matter for the days that follow the shift, that
   * is, without time ranges of their own (RN26).
   */
  defaultRanges?: TimeRange[];
  /** New hours of those days, whatever they had (e.g. the ranges the professional saved). */
  ranges?: TimeRange[];
  /** The salon's current date and time: only appointments that haven't started yet matter. */
  now: { date: string; time: string };
}

/**
 * Answers 409 when the change would leave future appointments (SCHEDULED or CONFIRMED that
 * haven't started yet) outside the professional's work schedule. With neither `defaultRanges`
 * nor `ranges`, the days leave the schedule and any future appointment conflicts. The message gives
 * how many there are and the first one, so the user can reschedule or cancel them first.
 */
export async function assertNoAppointmentsOutside(
  db: Reader,
  change: ScheduleChange,
): Promise<void> {
  const startMinutes = sql`(extract(epoch from ${appointments.startTime}) / 60)`;
  // RN29: an appointment is inside when it fits entirely in one range
  const inside = (range: TimeRange) =>
    sql`(${startMinutes} >= ${minutesOfDay(range.start)}
      and ${startMinutes} + ${appointments.durationMinutes} <= ${minutesOfDay(range.end)})`;

  // No ranges at all: like leaving the schedule, every future appointment is outside
  const outsideOf = (ranges: TimeRange[]) =>
    ranges.length ? sql`not (${or(...ranges.map(inside))})` : undefined;

  let outside: SQL | undefined;
  if (change.ranges) {
    outside = outsideOf(change.ranges);
  } else if (change.defaultRanges) {
    const followsShift = sql`not exists (select 1 from ${workTimeRanges}
      where ${workTimeRanges.workScheduleId} = ${workSchedules.id})`;
    outside = and(followsShift, outsideOf(change.defaultRanges));
  }

  const rows = await db
    .select({
      date: appointments.date,
      startTime: appointments.startTime,
      total: sql<number>`count(*) over ()`.mapWith(Number),
    })
    .from(appointments)
    .innerJoin(
      workSchedules,
      and(
        eq(workSchedules.professionalId, appointments.professionalId),
        // ISO day of the week, like work_schedules.day_of_week (1 = Monday ... 7 = Sunday)
        eq(workSchedules.dayOfWeek, sql`extract(isodow from ${appointments.date})`),
      ),
    )
    .where(
      and(
        change.days,
        inArray(appointments.status, EDITABLE_STATUSES),
        // Still to happen: a later day, or later today (YYYY-MM-DD HH:MM compares as text)
        sql`(${appointments.date}::text || ' ' || to_char(${appointments.startTime}, 'HH24:MI')) >= ${`${change.now.date} ${change.now.time}`}`,
        outside,
      ),
    )
    .orderBy(asc(appointments.date), asc(appointments.startTime))
    .limit(1);

  const [first] = rows;
  if (!first) return;
  const [year, month, day] = first.date.split('-');
  const which =
    first.total === 1
      ? 'Existe 1 agendamento futuro'
      : `Existem ${first.total} agendamentos futuros`;
  throw new ConflictException(
    `${which} que ficaria${first.total === 1 ? '' : 'm'} fora da jornada do profissional ` +
      `(o primeiro em ${day}/${month}/${year} às ${first.startTime.slice(0, 5)}). ` +
      'Remarque ou cancele antes de alterar a jornada.',
  );
}

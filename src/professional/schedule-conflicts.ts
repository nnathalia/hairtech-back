import { ConflictException, HttpStatus } from '@nestjs/common';
import { and, asc, eq, inArray, or, sql, type SQL } from 'drizzle-orm';
import { EDITABLE_STATUSES } from '../appointment/appointment-status';
import { minutesOfDay, type TimeRange } from '../appointment/work-hours';
import { toHHMM } from '../common/time';
import type { DrizzleDB } from '../db/database.constants';
import {
  appointments,
  customers,
  professionals,
  services,
  users,
  workSchedules,
  workTimeRanges,
} from '../db/schema';
import type { ScheduleConflictResponseDto } from './dto/schedule-conflict.dto';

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
 * how many there are and the first one, and "appointments" lists all of them (with customer,
 * service and professional), so the user can reschedule or cancel them first (RF16-NF03,
 * RF17-NF05, RF18-NF06).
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
      id: appointments.id,
      date: appointments.date,
      startTime: appointments.startTime,
      status: appointments.status,
      customer: { name: customers.name },
      service: { name: services.name },
      professional: { name: users.name },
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
    .innerJoin(customers, eq(customers.id, appointments.customerId))
    .innerJoin(services, eq(services.id, appointments.serviceId))
    .innerJoin(professionals, eq(professionals.id, appointments.professionalId))
    .innerJoin(users, eq(users.id, professionals.userId))
    .where(
      and(
        change.days,
        inArray(appointments.status, EDITABLE_STATUSES),
        // Still to happen: a later day, or later today (YYYY-MM-DD HH:MM compares as text)
        sql`(${appointments.date}::text || ' ' || to_char(${appointments.startTime}, 'HH24:MI')) >= ${`${change.now.date} ${change.now.time}`}`,
        outside,
      ),
    )
    .orderBy(asc(appointments.date), asc(appointments.startTime), asc(appointments.id));

  if (!rows.length) return;
  const conflicts = rows.map((row) => ({ ...row, startTime: toHHMM(row.startTime) }));
  const [first] = conflicts;
  const total = conflicts.length;
  const [year, month, day] = first.date.split('-');
  const which =
    total === 1 ? 'Existe 1 agendamento futuro' : `Existem ${total} agendamentos futuros`;
  const body: ScheduleConflictResponseDto = {
    message:
      `${which} que ficaria${total === 1 ? '' : 'm'} fora da jornada do profissional ` +
      `(o primeiro em ${day}/${month}/${year} às ${first.startTime}). ` +
      'Remarque ou cancele antes de alterar a jornada.',
    error: 'Conflict',
    statusCode: HttpStatus.CONFLICT,
    appointments: conflicts,
  };
  // An object body is sent as is, so it repeats the "error" and "statusCode" of the other 409s
  throw new ConflictException(body);
}

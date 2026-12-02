import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, asc, eq, inArray, ne, sql, type SQL } from 'drizzle-orm';
import {
  describeRanges,
  findOverlap,
  minutesOfDay,
  sortRanges,
  type TimeRange,
} from '../appointment/work-hours';
import type { SessionUser } from '../auth/types/jwt-payload';
import { localDateTime } from '../common/validators/date-time';
import { WEEK_DAY_LABELS, weekDayName, weekDayNumber, type WeekDay } from '../common/week-days';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import {
  defaultShifts,
  professionals,
  professionalSpecialties,
  services,
  specialties,
  users,
  workSchedules,
  workTimeRanges,
} from '../db/schema';
import { containsIgnoringAccents } from '../db/sql-helpers';
import { toHHMM } from '../default-shift/dto/default-shift-response.dto';
import type { ListProfessionalsQueryDto } from './dto/list-professionals-query.dto';
import type { CreateProfessionalDto, UpdateProfessionalDto } from './dto/professional-input.dto';
import type {
  ProfessionalListItemDto,
  ProfessionalResponseDto,
  WorkScheduleDayDto,
} from './dto/professional-response.dto';
import type { SetWorkTimeRangesDto } from './dto/work-time-ranges.dto';
import { assertNoAppointmentsOutside } from './schedule-conflicts';
import { workDayHours } from './work-day-hours';

const PROFILE_NOT_FOUND = 'Perfil profissional não encontrado';

/** The database or an open transaction: writes run inside the caller's transaction. */
export type DbExecutor = Pick<DrizzleDB, 'select' | 'insert' | 'update' | 'delete'>;

export const DEFAULT_SHIFT_REQUIRED =
  'Informe o turno padrão (defaultShiftId) para os novos dias de atendimento';

/**
 * Professional profile of the users with role PROFESSIONAL: their specialties (RF13) and their
 * work schedule (RF16), one row per day they work. Both always have at least one item.
 *
 * The admin authorizes the work days, each with a default shift. The professional may register
 * time ranges for each authorized day; they apply instead of the shift (RN23, RN24, RN26).
 */
@Injectable()
export class ProfessionalService {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    private readonly config: ConfigService,
  ) {}

  /** Professional profiles of the given users, keyed by user id (users without one are absent). */
  async findByUserIds(userIds: string[]): Promise<Map<string, ProfessionalResponseDto>> {
    const result = new Map<string, ProfessionalResponseDto>();
    if (!userIds.length) return result;

    const rows = await this.db
      .select({ id: professionals.id, userId: professionals.userId })
      .from(professionals)
      .where(inArray(professionals.userId, userIds));
    if (!rows.length) return result;

    const ids = rows.map((row) => row.id);
    const [specialtyRows, scheduleRows, rangeRows] = await Promise.all([
      this.db
        .select({
          professionalId: professionalSpecialties.professionalId,
          id: specialties.id,
          name: specialties.name,
        })
        .from(professionalSpecialties)
        .innerJoin(specialties, eq(professionalSpecialties.specialtyId, specialties.id))
        .where(inArray(professionalSpecialties.professionalId, ids))
        .orderBy(asc(specialties.name)),
      this.db
        .select({
          id: workSchedules.id,
          professionalId: workSchedules.professionalId,
          dayOfWeek: workSchedules.dayOfWeek,
          shiftId: defaultShifts.id,
          shiftName: defaultShifts.name,
          shiftStart: defaultShifts.startTime,
          shiftEnd: defaultShifts.endTime,
        })
        .from(workSchedules)
        .innerJoin(defaultShifts, eq(workSchedules.defaultShiftId, defaultShifts.id))
        .where(inArray(workSchedules.professionalId, ids))
        .orderBy(asc(workSchedules.dayOfWeek)),
      this.db
        .select({
          workScheduleId: workTimeRanges.workScheduleId,
          start: workTimeRanges.startTime,
          end: workTimeRanges.endTime,
        })
        .from(workTimeRanges)
        .innerJoin(workSchedules, eq(workTimeRanges.workScheduleId, workSchedules.id))
        .where(inArray(workSchedules.professionalId, ids))
        .orderBy(asc(workTimeRanges.startTime)),
    ]);

    const rangesByDay = new Map<string, TimeRange[]>();
    for (const { workScheduleId, start, end } of rangeRows) {
      const list = rangesByDay.get(workScheduleId) ?? [];
      list.push({ start, end });
      rangesByDay.set(workScheduleId, list);
    }

    const byId = new Map<string, ProfessionalResponseDto>();
    for (const row of rows) {
      const professional: ProfessionalResponseDto = {
        id: row.id,
        specialties: [],
        workDays: [],
        workSchedule: [],
      };
      byId.set(row.id, professional);
      result.set(row.userId, professional);
    }
    for (const { professionalId, id, name } of specialtyRows) {
      byId.get(professionalId)?.specialties.push({ id, name });
    }
    for (const row of scheduleRows) {
      const professional = byId.get(row.professionalId);
      if (!professional) continue;
      const day = weekDayName(row.dayOfWeek);
      professional.workDays.push(day);
      professional.workSchedule.push(
        toWorkScheduleDay(day, rangesByDay.get(row.id) ?? [], {
          id: row.shiftId,
          name: row.shiftName,
          start: row.shiftStart,
          end: row.shiftEnd,
        }),
      );
    }
    return result;
  }

  /**
   * Active professionals, by name, for booking (CSU10, RF19-NF02): with serviceId, only those
   * with the specialty the service requires (RN06). An unknown service answers 400, like the
   * booking itself.
   */
  async list(query: ListProfessionalsQueryDto): Promise<ProfessionalListItemDto[]> {
    const specialtyIds = query.specialtyId ? [query.specialtyId] : [];
    if (query.serviceId) {
      const [service] = await this.db
        .select({ specialtyId: services.specialtyId })
        .from(services)
        .where(eq(services.id, query.serviceId))
        .limit(1);
      if (!service) throw new BadRequestException('O serviço informado não existe');
      specialtyIds.push(service.specialtyId);
    }

    const conditions: (SQL | undefined)[] = [
      eq(users.active, true),
      eq(users.role, 'PROFESSIONAL'),
      query.search ? containsIgnoringAccents(users.name, query.search) : undefined,
      // Every specialty asked for (the service's and specialtyId's), not just one of them
      ...specialtyIds.map(
        (specialtyId) =>
          sql`${professionals.id} in (select ${professionalSpecialties.professionalId} from ${professionalSpecialties} where ${professionalSpecialties.specialtyId} = ${specialtyId})`,
      ),
    ];
    const rows = await this.db
      .select({ userId: users.id, name: users.name })
      .from(professionals)
      .innerJoin(users, eq(professionals.userId, users.id))
      .where(and(...conditions))
      .orderBy(asc(users.name), asc(users.id));

    const profiles = await this.findByUserIds(rows.map((row) => row.userId));
    return rows.flatMap(({ userId, name }) => {
      const profile = profiles.get(userId);
      if (!profile) return [];
      return [
        {
          id: profile.id,
          userId,
          name,
          specialties: profile.specialties,
          workDays: profile.workDays,
          workSchedule: profile.workSchedule,
        },
      ];
    });
  }

  /** Every specialty sent must exist (400 otherwise). Call it before opening the transaction. */
  async assertSpecialtiesExist(specialtyIds: string[] | undefined): Promise<void> {
    if (!specialtyIds?.length) return;
    const found = await this.db
      .select({ id: specialties.id })
      .from(specialties)
      .where(inArray(specialties.id, specialtyIds));
    if (found.length !== specialtyIds.length) {
      throw new BadRequestException('Uma ou mais especialidades informadas não existem');
    }
  }

  /**
   * Creates the professional profile of a new user, inside the caller's transaction. Every
   * work day starts with the chosen default shift.
   */
  async create(tx: DbExecutor, userId: string, dto: CreateProfessionalDto): Promise<void> {
    const [professional] = await tx
      .insert(professionals)
      .values({ userId })
      .returning({ id: professionals.id });
    await this.replaceSpecialties(tx, professional.id, dto.specialtyIds);
    await tx.insert(workSchedules).values(
      dto.workDays.map((day) => ({
        professionalId: professional.id,
        dayOfWeek: weekDayNumber(day),
        defaultShiftId: dto.defaultShiftId,
      })),
    );
  }

  /**
   * Applies what was sent, inside the caller's transaction:
   * - defaultShiftId: every day switches to it (days with their own ranges keep using them);
   * - workDays: removed days leave the schedule, kept days keep their hours, new days use
   *   defaultShiftId or, when not sent, the shift the professional already uses.
   * Creates the profile if the user doesn't have one yet (professionals registered before it).
   */
  async update(tx: DbExecutor, userId: string, dto: UpdateProfessionalDto): Promise<void> {
    let [professional] = await tx
      .select({ id: professionals.id })
      .from(professionals)
      .where(eq(professionals.userId, userId))
      .limit(1)
      // Locks the profile until the transaction ends: two edits of the same professional at
      // the same time run one after the other, so both can't add the same day
      .for('update');
    if (!professional) {
      [professional] = await tx
        .insert(professionals)
        .values({ userId })
        .returning({ id: professionals.id });
    }
    if (dto.specialtyIds) await this.replaceSpecialties(tx, professional.id, dto.specialtyIds);

    // Days first, so the shift switch below only checks the days that stay
    if (dto.workDays) {
      await this.replaceWorkDays(tx, professional.id, dto.workDays, dto.defaultShiftId);
    }
    if (dto.defaultShiftId) {
      await this.switchDefaultShift(tx, professional.id, dto.defaultShiftId);
    }
  }

  /**
   * The work schedule of the logged-in professional (404 when they have no professional
   * profile).
   */
  async ownSchedule(user: SessionUser): Promise<WorkScheduleDayDto[]> {
    const profile = (await this.findByUserIds([user.sub])).get(user.sub);
    if (!profile) throw new NotFoundException(PROFILE_NOT_FOUND);
    return profile.workSchedule;
  }

  /**
   * RN23/RN24/RN26: the logged-in professional replaces the time ranges of one of their work
   * days. Only days the admin authorized (400 otherwise); several ranges per day, without
   * overlapping (400); an empty list makes the day follow its default shift again. Future
   * appointments must still fit in one of the new ranges (409, RN29).
   */
  async setDayTimeRanges(
    user: SessionUser,
    day: WeekDay,
    dto: SetWorkTimeRangesDto,
  ): Promise<WorkScheduleDayDto> {
    const ranges = sortRanges(
      dto.timeRanges.map((range) => ({ start: range.startTime, end: range.endTime })),
    );
    for (const range of ranges) {
      if (minutesOfDay(range.end) <= minutesOfDay(range.start)) {
        throw new BadRequestException(
          `A faixa ${describeRanges([range])} termina antes de começar. O fim deve ser depois do início`,
        );
      }
    }
    const overlap = findOverlap(ranges);
    if (overlap) {
      throw new BadRequestException(
        `As faixas ${describeRanges(overlap).replace(', ', ' e ')} se sobrepõem. Uma faixa pode ` +
          'começar quando a anterior termina, mas não antes',
      );
    }

    return this.db.transaction(async (tx) => {
      const [professional] = await tx
        .select({ id: professionals.id })
        .from(professionals)
        .where(eq(professionals.userId, user.sub))
        .limit(1)
        // Same lock as update(): edits of the same professional's schedule run one at a time
        .for('update');
      if (!professional) throw new NotFoundException(PROFILE_NOT_FOUND);

      const hours = await workDayHours(tx, professional.id, weekDayNumber(day));
      if (!hours) {
        throw new BadRequestException(
          `${WEEK_DAY_LABELS[day].name} não é um dia de atendimento autorizado pelo ` +
            'administrador. Só é possível cadastrar faixas nos dias da sua jornada',
        );
      }

      await assertNoAppointmentsOutside(tx, {
        days: eq(workSchedules.id, hours.workScheduleId),
        // Without ranges, the day goes back to its default shift
        ranges: ranges.length ? ranges : [hours.shift],
        now: this.now(),
      });

      await tx
        .delete(workTimeRanges)
        .where(eq(workTimeRanges.workScheduleId, hours.workScheduleId));
      if (ranges.length) {
        await tx.insert(workTimeRanges).values(
          ranges.map((range) => ({
            workScheduleId: hours.workScheduleId,
            startTime: range.start,
            endTime: range.end,
          })),
        );
      }
      return toWorkScheduleDay(day, ranges, hours.shift);
    });
  }

  /**
   * Every day switches to the new default shift. Days with time ranges of their own keep using
   * them (RN26), so only the days that follow the shift get new hours.
   */
  private async switchDefaultShift(
    tx: DbExecutor,
    professionalId: string,
    defaultShiftId: string,
  ): Promise<void> {
    const usesShift = eq(workSchedules.professionalId, professionalId);
    const [shift] = await tx
      .select({ start: defaultShifts.startTime, end: defaultShifts.endTime })
      .from(defaultShifts)
      .where(eq(defaultShifts.id, defaultShiftId))
      .limit(1);
    if (shift) {
      await assertNoAppointmentsOutside(tx, {
        days: and(usesShift, ne(workSchedules.defaultShiftId, defaultShiftId)) as SQL,
        hours: shift,
        now: this.now(),
      });
    }
    await tx.update(workSchedules).set({ defaultShiftId }).where(usesShift);
  }

  /** The salon's current date and time (APP_TIME_ZONE). */
  private now(): { date: string; time: string } {
    return localDateTime(this.config.getOrThrow<string>('APP_TIME_ZONE'));
  }

  private async replaceSpecialties(
    tx: DbExecutor,
    professionalId: string,
    specialtyIds: string[],
  ): Promise<void> {
    await tx
      .delete(professionalSpecialties)
      .where(eq(professionalSpecialties.professionalId, professionalId));
    await tx
      .insert(professionalSpecialties)
      .values(specialtyIds.map((specialtyId) => ({ professionalId, specialtyId })));
  }

  /** Removes the days left out and adds the new ones; days that stay are not touched. */
  private async replaceWorkDays(
    tx: DbExecutor,
    professionalId: string,
    workDays: WeekDay[],
    defaultShiftId: string | undefined,
  ): Promise<void> {
    const wanted = new Set(workDays.map(weekDayNumber));
    const current = await tx
      .select({
        id: workSchedules.id,
        dayOfWeek: workSchedules.dayOfWeek,
        defaultShiftId: workSchedules.defaultShiftId,
      })
      .from(workSchedules)
      .where(eq(workSchedules.professionalId, professionalId));

    const removed = current.filter((row) => !wanted.has(row.dayOfWeek)).map((row) => row.id);
    if (removed.length) {
      // A day with future appointments can't leave the schedule (409)
      await assertNoAppointmentsOutside(tx, {
        days: inArray(workSchedules.id, removed),
        now: this.now(),
      });
      await tx.delete(workSchedules).where(inArray(workSchedules.id, removed));
    }

    const kept = new Set(current.map((row) => row.dayOfWeek));
    const added = [...wanted].filter((day) => !kept.has(day));
    if (!added.length) return;

    const shiftId =
      defaultShiftId ??
      current.find((row) => wanted.has(row.dayOfWeek) && row.defaultShiftId)?.defaultShiftId;
    if (!shiftId) throw new BadRequestException(DEFAULT_SHIFT_REQUIRED);

    await tx
      .insert(workSchedules)
      .values(added.map((dayOfWeek) => ({ professionalId, dayOfWeek, defaultShiftId: shiftId })));
  }
}

/** One day of the schedule: the professional's own ranges or, without them, the shift (RN26). */
export function toWorkScheduleDay(
  day: WeekDay,
  ownRanges: readonly TimeRange[],
  shift: TimeRange & { id: string; name: string },
): WorkScheduleDayDto {
  const ranges = sortRanges(ownRanges.length ? ownRanges : [shift]).map((range) => ({
    startTime: toHHMM(range.start),
    endTime: toHHMM(range.end),
  }));
  return {
    dayOfWeek: day,
    dayName: WEEK_DAY_LABELS[day].name,
    dayShortName: WEEK_DAY_LABELS[day].shortName,
    defaultShift: {
      id: shift.id,
      name: shift.name,
      startTime: toHHMM(shift.start),
      endTime: toHHMM(shift.end),
    },
    customHours: ownRanges.length > 0,
    timeRanges: ranges,
    startTime: ranges[0].startTime,
    endTime: ranges[ranges.length - 1].endTime,
  };
}

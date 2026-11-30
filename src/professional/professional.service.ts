import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, asc, eq, inArray, isNotNull, ne, type SQL } from 'drizzle-orm';
import { localDateTime } from '../common/validators/date-time';
import { WEEK_DAY_LABELS, weekDayName, weekDayNumber, type WeekDay } from '../common/week-days';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import {
  defaultShifts,
  professionals,
  professionalSpecialties,
  specialties,
  workSchedules,
} from '../db/schema';
import { toHHMM } from '../default-shift/dto/default-shift-response.dto';
import type { CreateProfessionalDto, UpdateProfessionalDto } from './dto/professional-input.dto';
import type { ProfessionalResponseDto } from './dto/professional-response.dto';
import { assertNoAppointmentsOutside } from './schedule-conflicts';

/** The database or an open transaction: writes run inside the caller's transaction. */
export type DbExecutor = Pick<DrizzleDB, 'select' | 'insert' | 'update' | 'delete'>;

export const DEFAULT_SHIFT_REQUIRED =
  'Informe o turno padrão (defaultShiftId) para os novos dias de atendimento';

/**
 * Professional profile of the users with role PROFESSIONAL: their specialties (RF13) and their
 * work schedule (RF16), one row per day they work. Both always have at least one item.
 *
 * A new work day uses a default shift; it keeps pointing to it (and follows its edits) until
 * the day gets its own hours.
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
    const [specialtyRows, scheduleRows] = await Promise.all([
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
          professionalId: workSchedules.professionalId,
          dayOfWeek: workSchedules.dayOfWeek,
          ownStart: workSchedules.startTime,
          ownEnd: workSchedules.endTime,
          shiftId: defaultShifts.id,
          shiftName: defaultShifts.name,
          shiftStart: defaultShifts.startTime,
          shiftEnd: defaultShifts.endTime,
        })
        .from(workSchedules)
        .leftJoin(defaultShifts, eq(workSchedules.defaultShiftId, defaultShifts.id))
        .where(inArray(workSchedules.professionalId, ids))
        .orderBy(asc(workSchedules.dayOfWeek)),
    ]);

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
      // The CHECK constraint guarantees one of the two: the shift's hours or the day's own
      const shift =
        row.shiftId !== null && row.shiftName !== null
          ? { id: row.shiftId, name: row.shiftName }
          : null;
      professional.workDays.push(day);
      professional.workSchedule.push({
        dayOfWeek: day,
        dayName: WEEK_DAY_LABELS[day].name,
        dayShortName: WEEK_DAY_LABELS[day].shortName,
        defaultShift: shift,
        startTime: toHHMM((shift ? row.shiftStart : row.ownStart) ?? ''),
        endTime: toHHMM((shift ? row.shiftEnd : row.ownEnd) ?? ''),
      });
    }
    return result;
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
   * - defaultShiftId: every day that uses a default shift switches to it (own hours stay);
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

  /** Every day that uses a default shift switches to the new one (own hours stay). */
  private async switchDefaultShift(
    tx: DbExecutor,
    professionalId: string,
    defaultShiftId: string,
  ): Promise<void> {
    const usesShift = and(
      eq(workSchedules.professionalId, professionalId),
      isNotNull(workSchedules.defaultShiftId),
    );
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

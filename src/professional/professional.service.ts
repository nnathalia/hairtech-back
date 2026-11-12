import { BadRequestException, Inject, Injectable } from '@nestjs/common';
import { asc, eq, inArray } from 'drizzle-orm';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import {
  professionals,
  professionalSpecialties,
  professionalWorkDays,
  specialties,
} from '../db/schema';
import type { CreateProfessionalDto, UpdateProfessionalDto } from './dto/professional-input.dto';
import type { ProfessionalResponseDto } from './dto/professional-response.dto';

/** The database or an open transaction: writes run inside the caller's transaction. */
export type DbExecutor = Pick<DrizzleDB, 'select' | 'insert' | 'update' | 'delete'>;

/**
 * Professional profile of the users with role PROFESSIONAL: their specialties (RF13) and the
 * days of the week they may work (RF16). Both lists always have at least one item.
 */
@Injectable()
export class ProfessionalService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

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
    const [specialtyRows, dayRows] = await Promise.all([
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
          professionalId: professionalWorkDays.professionalId,
          dayOfWeek: professionalWorkDays.dayOfWeek,
        })
        .from(professionalWorkDays)
        .where(inArray(professionalWorkDays.professionalId, ids))
        .orderBy(asc(professionalWorkDays.dayOfWeek)),
    ]);

    const byId = new Map<string, ProfessionalResponseDto>();
    for (const row of rows) {
      const professional: ProfessionalResponseDto = { id: row.id, specialties: [], workDays: [] };
      byId.set(row.id, professional);
      result.set(row.userId, professional);
    }
    for (const { professionalId, id, name } of specialtyRows) {
      byId.get(professionalId)?.specialties.push({ id, name });
    }
    for (const { professionalId, dayOfWeek } of dayRows) {
      byId.get(professionalId)?.workDays.push(dayOfWeek);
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

  /** Creates the professional profile of a new user, inside the caller's transaction. */
  async create(tx: DbExecutor, userId: string, dto: CreateProfessionalDto): Promise<void> {
    const [professional] = await tx
      .insert(professionals)
      .values({ userId })
      .returning({ id: professionals.id });
    await this.replaceSpecialties(tx, professional.id, dto.specialtyIds);
    await this.replaceWorkDays(tx, professional.id, dto.workDays);
  }

  /**
   * Replaces the lists that were sent, inside the caller's transaction. Creates the profile
   * if the user doesn't have one yet (professionals registered before this feature).
   */
  async update(tx: DbExecutor, userId: string, dto: UpdateProfessionalDto): Promise<void> {
    let [professional] = await tx
      .select({ id: professionals.id })
      .from(professionals)
      .where(eq(professionals.userId, userId))
      .limit(1);
    if (!professional) {
      [professional] = await tx
        .insert(professionals)
        .values({ userId })
        .returning({ id: professionals.id });
    }
    if (dto.specialtyIds) await this.replaceSpecialties(tx, professional.id, dto.specialtyIds);
    if (dto.workDays) await this.replaceWorkDays(tx, professional.id, dto.workDays);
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

  private async replaceWorkDays(
    tx: DbExecutor,
    professionalId: string,
    workDays: number[],
  ): Promise<void> {
    await tx
      .delete(professionalWorkDays)
      .where(eq(professionalWorkDays.professionalId, professionalId));
    await tx
      .insert(professionalWorkDays)
      .values(workDays.map((dayOfWeek) => ({ professionalId, dayOfWeek })));
  }
}

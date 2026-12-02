import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, eq, ne } from 'drizzle-orm';
import type { PgUpdateSetSource } from 'drizzle-orm/pg-core';
import {
  type DeletionBlocker,
  deletionBlockedMessage,
  NAMES_SHOWN,
} from '../common/deletion-blockers';
import { paginationMeta } from '../common/dto/pagination.dto';
import { emptyToNull } from '../common/transforms';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { isForeignKeyViolation, isUniqueViolation } from '../db/pg-errors';
import { professionals, professionalSpecialties, services, specialties, users } from '../db/schema';
import { containsIgnoringAccents, sameNormalizedName } from '../db/sql-helpers';
import { CreateSpecialtyDto } from './dto/create-specialty.dto';
import { ListSpecialtiesQueryDto } from './dto/list-specialties-query.dto';
import {
  SpecialtyListResponseDto,
  SpecialtyResponseDto,
  toSpecialtyResponse,
} from './dto/specialty-response.dto';
import { UpdateSpecialtyDto } from './dto/update-specialty.dto';

const NAME_IN_USE = 'Já existe uma especialidade com esse nome';
const NOT_FOUND = 'Especialidade não encontrada';

@Injectable()
export class SpecialtyService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(dto: CreateSpecialtyDto): Promise<SpecialtyResponseDto> {
    await this.assertNameAvailable(dto.name);

    const [created] = await this.saveOrConflict(() =>
      this.db
        .insert(specialties)
        .values({ name: dto.name, description: emptyToNull(dto.description) ?? null })
        .returning(),
    );
    return toSpecialtyResponse(created);
  }

  /** Paginated list in alphabetical order, optionally filtered by part of the name. */
  async findAll({
    search,
    page,
    limit,
  }: ListSpecialtiesQueryDto): Promise<SpecialtyListResponseDto> {
    const where = search ? containsIgnoringAccents(specialties.name, search) : undefined;

    const [total, rows] = await Promise.all([
      this.db.$count(specialties, where),
      this.db
        .select()
        .from(specialties)
        .where(where)
        .orderBy(asc(specialties.name), asc(specialties.id))
        .limit(limit)
        .offset((page - 1) * limit),
    ]);

    return { data: rows.map(toSpecialtyResponse), meta: paginationMeta(page, limit, total) };
  }

  async findOne(id: string): Promise<SpecialtyResponseDto> {
    const [specialty] = await this.db
      .select()
      .from(specialties)
      .where(eq(specialties.id, id))
      .limit(1);
    if (!specialty) {
      throw new NotFoundException(NOT_FOUND);
    }
    return toSpecialtyResponse(specialty);
  }

  async update(id: string, dto: UpdateSpecialtyDto): Promise<SpecialtyResponseDto> {
    const { name, description } = dto;
    if (name === undefined && description === undefined) {
      throw new BadRequestException('Informe ao menos um campo para atualizar');
    }
    if (name !== undefined) {
      await this.assertNameAvailable(name, id);
    }

    const changes: PgUpdateSetSource<typeof specialties> = {};
    if (name !== undefined) changes.name = name;
    if (description !== undefined) changes.description = emptyToNull(description);

    const [updated] = await this.saveOrConflict(() =>
      this.db.update(specialties).set(changes).where(eq(specialties.id, id)).returning(),
    );
    if (!updated) {
      throw new NotFoundException(NOT_FOUND);
    }
    return toSpecialtyResponse(updated);
  }

  /**
   * Permanently deletes the specialty. Specialties in use can't be deleted: tables that
   * reference "specialties" without ON DELETE CASCADE make Postgres reject the delete,
   * and we answer 409 telling which services and professionals use it (RN34).
   */
  async remove(id: string): Promise<void> {
    let deleted: { id: string } | undefined;
    try {
      // A savepoint: a rejected delete must not abort the request's transaction (see
      // runInTransaction), so the queries below can still tell what blocks it
      [deleted] = await this.db.transaction((tx) =>
        tx.delete(specialties).where(eq(specialties.id, id)).returning({ id: specialties.id }),
      );
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(
          deletionBlockedMessage('esta especialidade', await this.blockers(id)),
        );
      }
      throw error;
    }
    if (!deleted) {
      throw new NotFoundException(NOT_FOUND);
    }
  }

  /** The services that require the specialty and the professionals who have it. */
  private async blockers(id: string): Promise<DeletionBlocker[]> {
    const byService = eq(services.specialtyId, id);
    const byProfessional = eq(professionalSpecialties.specialtyId, id);
    const [serviceCount, serviceRows, professionalCount, professionalRows] = await Promise.all([
      this.db.$count(services, byService),
      this.db
        .select({ name: services.name })
        .from(services)
        .where(byService)
        .orderBy(asc(services.name))
        .limit(NAMES_SHOWN),
      this.db.$count(professionalSpecialties, byProfessional),
      this.db
        .select({ name: users.name })
        .from(professionalSpecialties)
        .innerJoin(professionals, eq(professionalSpecialties.professionalId, professionals.id))
        .innerJoin(users, eq(professionals.userId, users.id))
        .where(byProfessional)
        .orderBy(asc(users.name))
        .limit(NAMES_SHOWN),
    ]);
    return [
      {
        count: serviceCount,
        singular: 'serviço',
        plural: 'serviços',
        names: serviceRows.map((row) => row.name),
      },
      {
        count: professionalCount,
        singular: 'profissional',
        plural: 'profissionais',
        names: professionalRows.map((row) => row.name),
      },
    ];
  }

  /** Same comparison as the unique index: ignoring case and accents. */
  private async assertNameAvailable(name: string, exceptId?: string): Promise<void> {
    const [existing] = await this.db
      .select({ id: specialties.id })
      .from(specialties)
      .where(
        and(
          sameNormalizedName(specialties.name, name),
          exceptId ? ne(specialties.id, exceptId) : undefined,
        ),
      )
      .limit(1);
    if (existing) {
      throw new ConflictException(NAME_IN_USE);
    }
  }

  /** Runs an insert/update and answers 409 if another request took the name first. */
  private async saveOrConflict<T>(save: () => Promise<T>): Promise<T> {
    try {
      return await save();
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(NAME_IN_USE);
      }
      throw error;
    }
  }
}

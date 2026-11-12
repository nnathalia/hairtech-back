import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, eq, ne } from 'drizzle-orm';
import type { PgUpdateSetSource } from 'drizzle-orm/pg-core';
import { paginationMeta } from '../common/dto/pagination.dto';
import { emptyToNull } from '../common/transforms';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { isForeignKeyViolation, isUniqueViolation } from '../db/pg-errors';
import { specialties } from '../db/schema';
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
   * and we answer 409.
   */
  async remove(id: string): Promise<void> {
    let deleted: { id: string } | undefined;
    try {
      [deleted] = await this.db
        .delete(specialties)
        .where(eq(specialties.id, id))
        .returning({ id: specialties.id });
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException('Esta especialidade está em uso e não pode ser excluída');
      }
      throw error;
    }
    if (!deleted) {
      throw new NotFoundException(NOT_FOUND);
    }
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

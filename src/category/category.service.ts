import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, eq, ne } from 'drizzle-orm';
import type { PgUpdateSetSource } from 'drizzle-orm/pg-core';
import { deletionBlockedMessage, NAMES_SHOWN } from '../common/deletion-blockers';
import { paginationMeta } from '../common/dto/pagination.dto';
import { emptyToNull } from '../common/transforms';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { isForeignKeyViolation, isUniqueViolation } from '../db/pg-errors';
import { categories, services } from '../db/schema';
import { containsIgnoringAccents, sameNormalizedName } from '../db/sql-helpers';
import {
  CategoryListResponseDto,
  CategoryResponseDto,
  toCategoryResponse,
} from './dto/category-response.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
import { ListCategoriesQueryDto } from './dto/list-categories-query.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';

const NAME_IN_USE = 'Já existe uma categoria com esse nome';

@Injectable()
export class CategoryService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(dto: CreateCategoryDto): Promise<CategoryResponseDto> {
    await this.assertNameAvailable(dto.name);

    const [created] = await this.saveOrConflict(() =>
      this.db
        .insert(categories)
        .values({ name: dto.name, description: emptyToNull(dto.description) ?? null })
        .returning(),
    );
    return toCategoryResponse(created);
  }

  /** Paginated list in alphabetical order, optionally filtered by part of the name. */
  async findAll({ search, page, limit }: ListCategoriesQueryDto): Promise<CategoryListResponseDto> {
    const where = search ? containsIgnoringAccents(categories.name, search) : undefined;

    const [total, rows] = await Promise.all([
      this.db.$count(categories, where),
      this.db
        .select()
        .from(categories)
        .where(where)
        .orderBy(asc(categories.name), asc(categories.id))
        .limit(limit)
        .offset((page - 1) * limit),
    ]);

    return { data: rows.map(toCategoryResponse), meta: paginationMeta(page, limit, total) };
  }

  async findOne(id: string): Promise<CategoryResponseDto> {
    const [category] = await this.db
      .select()
      .from(categories)
      .where(eq(categories.id, id))
      .limit(1);
    if (!category) {
      throw new NotFoundException('Categoria não encontrada');
    }
    return toCategoryResponse(category);
  }

  async update(id: string, dto: UpdateCategoryDto): Promise<CategoryResponseDto> {
    const { name, description } = dto;
    if (name === undefined && description === undefined) {
      throw new BadRequestException('Informe ao menos um campo para atualizar');
    }
    if (name !== undefined) {
      await this.assertNameAvailable(name, id);
    }

    const changes: PgUpdateSetSource<typeof categories> = {};
    if (name !== undefined) changes.name = name;
    if (description !== undefined) changes.description = emptyToNull(description);

    const [updated] = await this.saveOrConflict(() =>
      this.db.update(categories).set(changes).where(eq(categories.id, id)).returning(),
    );
    if (!updated) {
      throw new NotFoundException('Categoria não encontrada');
    }
    return toCategoryResponse(updated);
  }

  /**
   * Permanently deletes the category. Categories in use (e.g. by services) can't be deleted:
   * tables that reference "categories" without ON DELETE CASCADE make Postgres reject the
   * delete, and we answer 409.
   */
  async remove(id: string): Promise<void> {
    let deleted: { id: string } | undefined;
    try {
      // A savepoint: a rejected delete must not abort the request's transaction (see
      // runInTransaction), so the queries below can still tell what blocks it
      [deleted] = await this.db.transaction((tx) =>
        tx.delete(categories).where(eq(categories.id, id)).returning({ id: categories.id }),
      );
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        // RN34: tell which services keep it from being deleted
        const byCategory = eq(services.categoryId, id);
        const [count, rows] = await Promise.all([
          this.db.$count(services, byCategory),
          this.db
            .select({ name: services.name })
            .from(services)
            .where(byCategory)
            .orderBy(asc(services.name))
            .limit(NAMES_SHOWN),
        ]);
        throw new ConflictException(
          deletionBlockedMessage('esta categoria', [
            { count, singular: 'serviço', plural: 'serviços', names: rows.map((r) => r.name) },
          ]),
        );
      }
      throw error;
    }
    if (!deleted) {
      throw new NotFoundException('Categoria não encontrada');
    }
  }

  /** Same comparison as the unique index: ignoring case and accents. */
  private async assertNameAvailable(name: string, exceptId?: string): Promise<void> {
    const [existing] = await this.db
      .select({ id: categories.id })
      .from(categories)
      .where(
        and(
          sameNormalizedName(categories.name, name),
          exceptId ? ne(categories.id, exceptId) : undefined,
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

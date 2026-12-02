import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, eq, ne } from 'drizzle-orm';
import type { PgUpdateSetSource } from 'drizzle-orm/pg-core';
import { deletionBlockedMessage } from '../common/deletion-blockers';
import { paginationMeta } from '../common/dto/pagination.dto';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { isForeignKeyViolation, isUniqueViolation } from '../db/pg-errors';
import { appointments, categories, services, specialties } from '../db/schema';
import { containsIgnoringAccents, sameNormalizedName } from '../db/sql-helpers';
import { CreateServiceDto } from './dto/create-service.dto';
import { ListServicesQueryDto } from './dto/list-services-query.dto';
import { ServiceListResponseDto, ServiceResponseDto } from './dto/service-response.dto';
import { UpdateServiceDto } from './dto/update-service.dto';

const NAME_IN_USE = 'Já existe um serviço com esse nome';
const NOT_FOUND = 'Serviço não encontrado';
const CATEGORY_NOT_FOUND = 'A categoria informada não existe';
const SPECIALTY_NOT_FOUND = 'A especialidade informada não existe';

/** Salon services (the catalog), each with one category and one required specialty. */
@Injectable()
export class ServiceService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(dto: CreateServiceDto): Promise<ServiceResponseDto> {
    await this.assertReferencesExist(dto.categoryId, dto.specialtyId);
    await this.assertNameAvailable(dto.name);

    const [created] = await this.save(() =>
      this.db
        .insert(services)
        .values({
          name: dto.name,
          categoryId: dto.categoryId,
          specialtyId: dto.specialtyId,
          durationMinutes: dto.durationMinutes,
          price: dto.price,
          active: dto.active ?? true,
        })
        .returning({ id: services.id }),
    );
    return this.findOne(created.id);
  }

  /** Paginated list in alphabetical order, with optional search and filters. */
  async findAll(query: ListServicesQueryDto): Promise<ServiceListResponseDto> {
    const { search, categoryId, specialtyId, active, page, limit } = query;
    const where = and(
      search ? containsIgnoringAccents(services.name, search) : undefined,
      categoryId ? eq(services.categoryId, categoryId) : undefined,
      specialtyId ? eq(services.specialtyId, specialtyId) : undefined,
      active !== undefined ? eq(services.active, active) : undefined,
    );

    const [total, data] = await Promise.all([
      this.db.$count(services, where),
      this.selectWithNames()
        .where(where)
        .orderBy(asc(services.name), asc(services.id))
        .limit(limit)
        .offset((page - 1) * limit),
    ]);

    return { data, meta: paginationMeta(page, limit, total) };
  }

  async findOne(id: string): Promise<ServiceResponseDto> {
    const [service] = await this.selectWithNames().where(eq(services.id, id)).limit(1);
    if (!service) {
      throw new NotFoundException(NOT_FOUND);
    }
    return service;
  }

  async update(id: string, dto: UpdateServiceDto): Promise<ServiceResponseDto> {
    const changes: PgUpdateSetSource<typeof services> = {};
    if (dto.name !== undefined) changes.name = dto.name;
    if (dto.categoryId !== undefined) changes.categoryId = dto.categoryId;
    if (dto.specialtyId !== undefined) changes.specialtyId = dto.specialtyId;
    if (dto.durationMinutes !== undefined) changes.durationMinutes = dto.durationMinutes;
    if (dto.price !== undefined) changes.price = dto.price;
    if (dto.active !== undefined) changes.active = dto.active;
    if (Object.keys(changes).length === 0) {
      throw new BadRequestException('Informe ao menos um campo para atualizar');
    }

    await this.assertReferencesExist(dto.categoryId, dto.specialtyId);
    if (dto.name !== undefined) {
      await this.assertNameAvailable(dto.name, id);
    }

    const [updated] = await this.save(() =>
      this.db
        .update(services)
        .set(changes)
        .where(eq(services.id, id))
        .returning({ id: services.id }),
    );
    if (!updated) {
      throw new NotFoundException(NOT_FOUND);
    }
    return this.findOne(id);
  }

  /**
   * Permanently deletes the service. Services in use (e.g. by appointments) can't be deleted:
   * tables that reference "services" without ON DELETE CASCADE make Postgres reject the
   * delete, and we answer 409. Such a service can be deactivated instead (active: false).
   */
  async remove(id: string): Promise<void> {
    let deleted: { id: string } | undefined;
    try {
      // A savepoint: a rejected delete must not abort the request's transaction (see
      // runInTransaction), so the count below can still run
      [deleted] = await this.db.transaction((tx) =>
        tx.delete(services).where(eq(services.id, id)).returning({ id: services.id }),
      );
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        // RN34: tell which records keep it from being deleted
        const count = await this.db.$count(appointments, eq(appointments.serviceId, id));
        throw new ConflictException(
          deletionBlockedMessage('este serviço', [
            { count, singular: 'agendamento', plural: 'agendamentos' },
          ]) + ' Inative-o (active: false).',
        );
      }
      throw error;
    }
    if (!deleted) {
      throw new NotFoundException(NOT_FOUND);
    }
  }

  /** The service with the id and name of its category and specialty. */
  private selectWithNames() {
    return this.db
      .select({
        id: services.id,
        name: services.name,
        category: { id: categories.id, name: categories.name },
        specialty: { id: specialties.id, name: specialties.name },
        durationMinutes: services.durationMinutes,
        price: services.price,
        active: services.active,
      })
      .from(services)
      .innerJoin(categories, eq(services.categoryId, categories.id))
      .innerJoin(specialties, eq(services.specialtyId, specialties.id))
      .$dynamic();
  }

  /** The category and specialty sent in the body must exist (400 otherwise). */
  private async assertReferencesExist(categoryId?: string, specialtyId?: string): Promise<void> {
    const [category, specialty] = await Promise.all([
      categoryId
        ? this.db
            .select({ id: categories.id })
            .from(categories)
            .where(eq(categories.id, categoryId))
            .limit(1)
        : [{ id: '' }],
      specialtyId
        ? this.db
            .select({ id: specialties.id })
            .from(specialties)
            .where(eq(specialties.id, specialtyId))
            .limit(1)
        : [{ id: '' }],
    ]);
    if (!category.length) throw new BadRequestException(CATEGORY_NOT_FOUND);
    if (!specialty.length) throw new BadRequestException(SPECIALTY_NOT_FOUND);
  }

  /** Same comparison as the unique index: ignoring case and accents. */
  private async assertNameAvailable(name: string, exceptId?: string): Promise<void> {
    const [existing] = await this.db
      .select({ id: services.id })
      .from(services)
      .where(
        and(
          sameNormalizedName(services.name, name),
          exceptId ? ne(services.id, exceptId) : undefined,
        ),
      )
      .limit(1);
    if (existing) {
      throw new ConflictException(NAME_IN_USE);
    }
  }

  /**
   * Runs an insert/update, translating what another request may have changed in between:
   * the name was taken (409) or the category/specialty was deleted (400).
   */
  private async save<T>(write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(NAME_IN_USE);
      }
      if (isForeignKeyViolation(error)) {
        throw new BadRequestException('A categoria ou a especialidade informada não existe');
      }
      throw error;
    }
  }
}

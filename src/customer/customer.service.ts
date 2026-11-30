import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, eq, inArray, like, or, type SQL } from 'drizzle-orm';
import type { PgUpdateSetSource } from 'drizzle-orm/pg-core';
import type { SessionUser } from '../auth/types/jwt-payload';
import { deletionBlockedMessage } from '../common/deletion-blockers';
import { paginationMeta } from '../common/dto/pagination.dto';
import { emptyToNull } from '../common/transforms';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { isForeignKeyViolation, isUniqueViolation } from '../db/pg-errors';
import { appointments, customers, professionals } from '../db/schema';
import { containsIgnoringAccents } from '../db/sql-helpers';
import type { Customer } from '../db/schema';
import { CreateCustomerDto } from './dto/create-customer.dto';
import {
  CustomerListResponseDto,
  CustomerResponseDto,
  toCustomerResponse,
} from './dto/customer-response.dto';
import { ListCustomersQueryDto } from './dto/list-customers-query.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';

const PHONE_IN_USE = 'Telefone já cadastrado para outro cliente';

@Injectable()
export class CustomerService {
  constructor(@Inject(DRIZZLE) private readonly db: DrizzleDB) {}

  async create(dto: CreateCustomerDto): Promise<CustomerResponseDto> {
    if (await this.findByPhone(dto.phone)) {
      throw new ConflictException(PHONE_IN_USE);
    }

    const [created] = await this.saveOrConflict(() =>
      this.db
        .insert(customers)
        .values({
          name: dto.name,
          phone: dto.phone,
          birthDate: dto.birthDate ?? null,
          notes: emptyToNull(dto.notes) ?? null,
        })
        .returning(),
    );
    return toCustomerResponse(created);
  }

  /**
   * Paginated list in alphabetical order, optionally filtered by part of the name or phone.
   * A professional sees only the customers of their own appointments (RN07).
   */
  async findAll(
    { search, page, limit }: ListCustomersQueryDto,
    user: SessionUser,
  ): Promise<CustomerListResponseDto> {
    const where = and(this.searchCondition(search), this.visibleTo(user));

    const [total, rows] = await Promise.all([
      this.db.$count(customers, where),
      this.db
        .select()
        .from(customers)
        .where(where)
        .orderBy(asc(customers.name), asc(customers.id))
        .limit(limit)
        .offset((page - 1) * limit),
    ]);

    return {
      data: rows.map(toCustomerResponse),
      meta: paginationMeta(page, limit, total),
    };
  }

  /** A professional only sees the customers of their own appointments (404 for the others). */
  async findOne(id: string, user: SessionUser): Promise<CustomerResponseDto> {
    const [customer] = await this.db
      .select()
      .from(customers)
      .where(and(eq(customers.id, id), this.visibleTo(user)))
      .limit(1);
    if (!customer) {
      throw new NotFoundException('Cliente não encontrado');
    }
    return toCustomerResponse(customer);
  }

  async update(id: string, dto: UpdateCustomerDto): Promise<CustomerResponseDto> {
    const { name, phone, birthDate, notes } = dto;
    if ([name, phone, birthDate, notes].every((value) => value === undefined)) {
      throw new BadRequestException('Informe ao menos um campo para atualizar');
    }

    if (phone !== undefined) {
      const owner = await this.findByPhone(phone);
      if (owner && owner.id !== id) {
        throw new ConflictException(PHONE_IN_USE);
      }
    }

    const changes: PgUpdateSetSource<typeof customers> = {};
    if (name !== undefined) changes.name = name;
    if (phone !== undefined) changes.phone = phone;
    if (birthDate !== undefined) changes.birthDate = birthDate;
    if (notes !== undefined) changes.notes = emptyToNull(notes);

    const [updated] = await this.saveOrConflict(() =>
      this.db.update(customers).set(changes).where(eq(customers.id, id)).returning(),
    );
    if (!updated) {
      throw new NotFoundException('Cliente não encontrado');
    }
    return toCustomerResponse(updated);
  }

  /**
   * Permanently deletes the customer. Customers with history (appointments, services...)
   * can't be deleted: tables that reference "customers" without ON DELETE CASCADE make
   * Postgres reject the delete, and we answer 409.
   */
  async remove(id: string): Promise<void> {
    let deleted: { id: string } | undefined;
    try {
      [deleted] = await this.db
        .delete(customers)
        .where(eq(customers.id, id))
        .returning({ id: customers.id });
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        // RN34: tell which records keep it from being deleted
        const count = await this.db.$count(appointments, eq(appointments.customerId, id));
        throw new ConflictException(
          deletionBlockedMessage('este cliente', [
            { count, singular: 'agendamento', plural: 'agendamentos' },
          ]),
        );
      }
      throw error;
    }
    if (!deleted) {
      throw new NotFoundException('Cliente não encontrado');
    }
  }

  /**
   * RN07: ADMIN and RECEPTIONIST see every customer; a PROFESSIONAL only those with at least
   * one appointment (any status) with them.
   */
  private visibleTo(user: SessionUser): SQL | undefined {
    if (user.role !== 'PROFESSIONAL') return undefined;
    return inArray(
      customers.id,
      this.db
        .select({ id: appointments.customerId })
        .from(appointments)
        .innerJoin(professionals, eq(appointments.professionalId, professionals.id))
        .where(eq(professionals.userId, user.sub)),
    );
  }

  private async findByPhone(phone: string): Promise<Customer | null> {
    const [customer] = await this.db
      .select()
      .from(customers)
      .where(eq(customers.phone, phone))
      .limit(1);
    return customer ?? null;
  }

  /**
   * Name contains the text, ignoring case and accents ("joao" finds "João"; needs the
   * unaccent extension, migration 0003), or phone contains its digits.
   */
  private searchCondition(search?: string) {
    if (!search) return undefined;
    const digits = search.replace(/\D/g, '');
    return or(
      containsIgnoringAccents(customers.name, search),
      digits ? like(customers.phone, `%${digits}%`) : undefined,
    );
  }

  /** Runs an insert/update and answers 409 if another request took the phone first. */
  private async saveOrConflict<T>(save: () => Promise<T>): Promise<T> {
    try {
      return await save();
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictException(PHONE_IN_USE);
      }
      throw error;
    }
  }
}

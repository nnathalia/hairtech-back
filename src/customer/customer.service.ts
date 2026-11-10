import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { asc, eq, like, or, sql } from 'drizzle-orm';
import type { PgUpdateSetSource } from 'drizzle-orm/pg-core';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { isForeignKeyViolation, isUniqueViolation } from '../db/pg-errors';
import { customers } from '../db/schema';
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

/** Escapes LIKE wildcards so a search for "50%" looks for the text "50%". */
const escapeLike = (text: string) => text.replace(/[\\%_]/g, '\\$&');

/** Empty notes are stored as null. */
const emptyToNull = (value: string | null | undefined) => (value === '' ? null : value);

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

  /** Paginated list in alphabetical order, optionally filtered by part of the name or phone. */
  async findAll({ search, page, limit }: ListCustomersQueryDto): Promise<CustomerListResponseDto> {
    const where = this.searchCondition(search);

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
      meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  async findOne(id: string): Promise<CustomerResponseDto> {
    const [customer] = await this.db.select().from(customers).where(eq(customers.id, id)).limit(1);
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
        throw new ConflictException(
          'Este cliente possui histórico ou agendamentos e não pode ser excluído',
        );
      }
      throw error;
    }
    if (!deleted) {
      throw new NotFoundException('Cliente não encontrado');
    }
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
      sql`unaccent(${customers.name}) ilike unaccent(${`%${escapeLike(search)}%`})`,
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

import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { and, asc, desc, eq, inArray, like, or, sql, type SQL } from 'drizzle-orm';
import type { PgUpdateSetSource } from 'drizzle-orm/pg-core';
import type { SessionUser } from '../auth/types/jwt-payload';
import { roundMoney } from '../billing/billing-period';
import { deletionBlockedMessage } from '../common/deletion-blockers';
import { paginationMeta, type PaginationQueryDto } from '../common/dto/pagination.dto';
import { addMinutes, toHHMM } from '../common/time';
import { emptyToNull } from '../common/transforms';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { isForeignKeyViolation, isUniqueViolation } from '../db/pg-errors';
import { appointments, customers, professionals, services, users } from '../db/schema';
import { containsIgnoringAccents } from '../db/sql-helpers';
import type { Customer } from '../db/schema';
import { CreateCustomerDto } from './dto/create-customer.dto';
import type { CustomerHistoryResponseDto } from './dto/customer-history-response.dto';
import {
  CustomerListResponseDto,
  CustomerResponseDto,
  NO_VISITS,
  toCustomerResponse,
} from './dto/customer-response.dto';
import { ListCustomersQueryDto } from './dto/list-customers-query.dto';
import { UpdateCustomerDto } from './dto/update-customer.dto';

const PHONE_IN_USE = 'Telefone já cadastrado para outro cliente';

/** A row of selectWithVisits as the API returns it: no visits when the left join found none. */
function toResponseWithVisits(row: {
  customer: Customer;
  visits: number | null;
  lastVisit: string | null;
}): CustomerResponseDto {
  return toCustomerResponse(row.customer, {
    visits: row.visits ?? 0,
    lastVisit: row.lastVisit ?? null,
  });
}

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
   * Paginated list, optionally filtered by part of the name or phone, in alphabetical order or
   * by last visit (newest first, customers without visits last). Each customer comes with their
   * visits (RN08: COMPLETED appointments). A professional sees only the customers of their own
   * appointments (RN07), but the visits count every professional, like the history.
   */
  async findAll(
    { search, sort, page, limit }: ListCustomersQueryDto,
    user: SessionUser,
  ): Promise<CustomerListResponseDto> {
    const where = and(this.searchCondition(search), this.visibleTo(user));
    const stats = this.visitStats();
    const order =
      sort === 'lastVisit'
        ? [sql`${stats.lastVisit} desc nulls last`, asc(customers.name), asc(customers.id)]
        : [asc(customers.name), asc(customers.id)];

    const [total, rows] = await Promise.all([
      this.db.$count(customers, where),
      this.selectWithVisits(stats)
        .where(where)
        .orderBy(...order)
        .limit(limit)
        .offset((page - 1) * limit),
    ]);

    return {
      data: rows.map(toResponseWithVisits),
      meta: paginationMeta(page, limit, total),
    };
  }

  /** A professional only sees the customers of their own appointments (404 for the others). */
  async findOne(id: string, user: SessionUser): Promise<CustomerResponseDto> {
    const [row] = await this.selectWithVisits(this.visitStats())
      .where(and(eq(customers.id, id), this.visibleTo(user)))
      .limit(1);
    if (!row) {
      throw new NotFoundException('Cliente não encontrado');
    }
    return toResponseWithVisits(row);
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
    const [stats] = await this.db
      .select({
        visits: sql<number>`count(*)::int`,
        lastVisit: sql<string | null>`max(${appointments.date})::text`,
      })
      .from(appointments)
      .where(and(eq(appointments.customerId, id), eq(appointments.status, 'COMPLETED')));
    return toCustomerResponse(updated, stats ?? NO_VISITS);
  }

  /**
   * Permanently deletes the customer. Customers with history (appointments, services...)
   * can't be deleted: tables that reference "customers" without ON DELETE CASCADE make
   * Postgres reject the delete, and we answer 409.
   */
  async remove(id: string): Promise<void> {
    let deleted: { id: string } | undefined;
    try {
      // A savepoint: a rejected delete must not abort the request's transaction (see
      // runInTransaction), so the count below can still run
      [deleted] = await this.db.transaction((tx) =>
        tx.delete(customers).where(eq(customers.id, id)).returning({ id: customers.id }),
      );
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
   * RN08: the customer's history, made only of COMPLETED appointments, newest first. The other
   * statuses aren't history. Whoever can see the customer (RN07) sees their whole history, with
   * every professional (product decision); a customer the user can't see answers 404.
   * RF11: the summary has the count and the sum of the prices of the whole history.
   */
  async history(
    id: string,
    { page, limit }: PaginationQueryDto,
    user: SessionUser,
  ): Promise<CustomerHistoryResponseDto> {
    await this.findOne(id, user);

    const where = and(eq(appointments.customerId, id), eq(appointments.status, 'COMPLETED'));
    const [[totals], rows] = await Promise.all([
      this.db
        .select({
          total: sql<number>`count(*)::int`,
          // text keeps numeric precision until rounded
          totalValue: sql<string>`coalesce(sum(${appointments.price}), 0)::text`,
        })
        .from(appointments)
        .where(where),
      this.db
        .select({
          id: appointments.id,
          customer: { id: customers.id, name: customers.name, phone: customers.phone },
          service: { id: services.id, name: services.name },
          professional: { id: professionals.id, name: users.name },
          date: appointments.date,
          startTime: appointments.startTime,
          durationMinutes: appointments.durationMinutes,
          price: appointments.price,
          status: appointments.status,
          notes: appointments.notes,
        })
        .from(appointments)
        .innerJoin(customers, eq(appointments.customerId, customers.id))
        .innerJoin(services, eq(appointments.serviceId, services.id))
        .innerJoin(professionals, eq(appointments.professionalId, professionals.id))
        .innerJoin(users, eq(professionals.userId, users.id))
        .where(where)
        .orderBy(desc(appointments.date), desc(appointments.startTime), desc(appointments.id))
        .limit(limit)
        .offset((page - 1) * limit),
    ]);

    const total = totals?.total ?? 0;
    return {
      data: rows.map((row) => {
        const startTime = toHHMM(row.startTime);
        return { ...row, startTime, endTime: addMinutes(startTime, row.durationMinutes) };
      }),
      meta: paginationMeta(page, limit, total),
      summary: { total, totalValue: roundMoney(Number(totals?.totalValue ?? 0)) },
    };
  }

  /**
   * Visits per customer (RN08: COMPLETED appointments): how many and the date of the last one,
   * as YYYY-MM-DD text. Customers without visits have no row.
   */
  private visitStats() {
    return this.db
      .select({
        customerId: appointments.customerId,
        visits: sql<number>`count(*)::int`.as('visits'),
        lastVisit: sql<string>`max(${appointments.date})::text`.as('last_visit'),
      })
      .from(appointments)
      .where(eq(appointments.status, 'COMPLETED'))
      .groupBy(appointments.customerId)
      .as('visit_stats');
  }

  /** Customers with their visits; the left join keeps customers without any. */
  private selectWithVisits(stats: ReturnType<CustomerService['visitStats']>) {
    return this.db
      .select({ customer: customers, visits: stats.visits, lastVisit: stats.lastVisit })
      .from(customers)
      .leftJoin(stats, eq(stats.customerId, customers.id))
      .$dynamic();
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

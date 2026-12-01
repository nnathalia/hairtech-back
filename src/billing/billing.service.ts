import { BadRequestException, Inject, Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { and, asc, between, desc, eq, sql, type SQL } from 'drizzle-orm';
import type { PgColumn } from 'drizzle-orm/pg-core';
import { AuditService } from '../audit/audit.service';
import type { SessionUser } from '../auth/types/jwt-payload';
import { localDateTime } from '../common/validators/date-time';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { appointments, categories, professionals, services, users } from '../db/schema';
import {
  daysInPeriod,
  MAX_PERIOD_DAYS,
  percentChange,
  type Period,
  periodWeeks,
  previousPeriod,
  roundMoney,
  share,
} from './billing-period';
import type {
  BillingGroupDto,
  BillingReport,
  BillingResponseDto,
  BillingSummaryDto,
} from './dto/billing-response.dto';
import { formatMoney, formatPeriod } from './billing-format';

const COMPLETED = eq(appointments.status, 'COMPLETED');
/** Sum of the completed appointments' prices; text keeps numeric precision until rounded. */
const REVENUE = sql<string>`coalesce(sum(${appointments.price}), 0)::text`;
const COUNT = sql<number>`count(*)::int`;

/**
 * Billing (RN17, RN18, RN45): figures computed from the appointments themselves, with no table
 * of their own. Only COMPLETED appointments count as revenue, using the price copied when they
 * were booked (RN10), so later price changes don't rewrite the past.
 */
@Injectable()
export class BillingService {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    private readonly config: ConfigService,
    private readonly audit: AuditService,
  ) {}

  /** The billing query: the same figures the PDF report shows. */
  async summary(period: Period): Promise<BillingResponseDto> {
    assertValidPeriod(period);
    const previous = previousPeriod(period);
    const inPeriod = this.inPeriod(period);

    const [current, before, weekRows, byService, byProfessional, byCategory] = await Promise.all([
      this.totals(period),
      this.totals(previous),
      this.db
        .select({
          index: sql<number>`floor((${appointments.date} - ${period.dateFrom}::date) / 7)::int`,
          completed: COUNT,
          revenue: REVENUE,
        })
        .from(appointments)
        .where(and(COMPLETED, inPeriod))
        .groupBy(sql`1`),
      this.groupBy(services.id, services.name, inPeriod, (q) =>
        q.innerJoin(services, eq(appointments.serviceId, services.id)),
      ),
      this.groupBy(professionals.id, users.name, inPeriod, (q) =>
        q
          .innerJoin(professionals, eq(appointments.professionalId, professionals.id))
          .innerJoin(users, eq(professionals.userId, users.id)),
      ),
      this.groupBy(categories.id, categories.name, inPeriod, (q) =>
        q
          .innerJoin(services, eq(appointments.serviceId, services.id))
          .innerJoin(categories, eq(services.categoryId, categories.id)),
      ),
    ]);

    const byWeek = new Map(weekRows.map((row) => [row.index, row]));
    const weeks = periodWeeks(period).map((week, index) => ({
      ...week,
      total: roundMoney(Number(byWeek.get(index)?.revenue ?? 0)),
      completed: byWeek.get(index)?.completed ?? 0,
      best: false,
    }));
    // Highlights one week only: the first with the highest revenue, if any revenue at all
    const best = weeks.reduce<number>(
      (top, w, i) => (w.total > (weeks[top]?.total ?? 0) ? i : top),
      -1,
    );
    if (best >= 0) weeks[best].best = true;

    const withShare = (rows: Omit<BillingGroupDto, 'share'>[]) =>
      rows.map((row) => ({ ...row, share: share(row.total, current.total) }));

    return {
      period: { dateFrom: period.dateFrom, dateTo: period.dateTo },
      summary: current,
      comparison: {
        period: previous,
        totalChange: percentChange(current.total, before.total),
        completedChange: current.completed - before.completed,
        averageTicketChange: percentChange(current.averageTicket, before.averageTicket),
      },
      weeks,
      byService: withShare(byService),
      byProfessional: withShare(byProfessional),
      byCategory: withShare(byCategory),
    };
  }

  /**
   * RN45: the report has exactly the figures of the query for the same period, plus the
   * period, when it was issued and by whom. Issuing it is recorded in the audit trail.
   */
  async report(period: Period, user: SessionUser): Promise<BillingReport> {
    const summary = await this.summary(period);
    const [issuer] = await this.db
      .select({ id: users.id, name: users.name })
      .from(users)
      .where(eq(users.id, user.sub))
      .limit(1);
    if (!issuer) throw new UnauthorizedException('Usuário não encontrado ou inativo');

    await this.audit.record({
      userId: issuer.id,
      module: 'Faturamento',
      action: 'Gerar relatório',
      description:
        `Período ${formatPeriod(period)} — ${summary.summary.completed} atendimentos ` +
        `concluídos, ${formatMoney(summary.summary.total)}`,
    });
    // The query's figures untouched, plus who issued it and when
    return {
      period: summary.period,
      summary: summary.summary,
      comparison: summary.comparison,
      weeks: summary.weeks,
      byService: summary.byService,
      byProfessional: summary.byProfessional,
      byCategory: summary.byCategory,
      issuedAt: localDateTime(this.config.getOrThrow<string>('APP_TIME_ZONE')),
      issuedBy: issuer,
    };
  }

  private inPeriod({ dateFrom, dateTo }: Period): SQL {
    return between(appointments.date, dateFrom, dateTo);
  }

  /** Revenue, completed, canceled and all appointments of a period. */
  private async totals(period: Period): Promise<BillingSummaryDto> {
    const [row] = await this.db
      .select({
        completed: sql<number>`(count(*) filter (where ${COMPLETED}))::int`,
        revenue: sql<string>`coalesce(sum(${appointments.price}) filter (where ${COMPLETED}), 0)::text`,
        canceled: sql<number>`(count(*) filter (where ${appointments.status} = 'CANCELED'))::int`,
        appointments: COUNT,
      })
      .from(appointments)
      .where(this.inPeriod(period));

    const total = roundMoney(Number(row?.revenue ?? 0));
    const completed = row?.completed ?? 0;
    const all = row?.appointments ?? 0;
    const canceled = row?.canceled ?? 0;
    return {
      total,
      completed,
      averageTicket: completed ? roundMoney(total / completed) : 0,
      canceled,
      appointments: all,
      cancellationRate: share(canceled, all),
    };
  }

  /** Completed appointments of the period grouped by one entity, highest revenue first. */
  private async groupBy(
    id: PgColumn,
    name: PgColumn,
    inPeriod: SQL,
    join: (
      query: ReturnType<BillingService['groupBase']>,
    ) => ReturnType<BillingService['groupBase']>,
  ): Promise<Omit<BillingGroupDto, 'share'>[]> {
    const rows = await join(this.groupBase(id, name))
      .where(and(COMPLETED, inPeriod))
      .groupBy(id, name)
      .orderBy(desc(sql`sum(${appointments.price})`), asc(name));
    return rows.map((row) => ({
      id: row.id,
      name: row.name,
      completed: row.completed,
      total: roundMoney(Number(row.revenue)),
    }));
  }

  private groupBase(id: PgColumn, name: PgColumn) {
    return this.db
      .select({
        id: sql<string>`${id}`,
        name: sql<string>`${name}`,
        completed: COUNT,
        revenue: REVENUE,
      })
      .from(appointments)
      .$dynamic();
  }
}

/** dateFrom up to dateTo, at most MAX_PERIOD_DAYS days (400 otherwise). */
export function assertValidPeriod({ dateFrom, dateTo }: Period): void {
  if (dateFrom > dateTo) {
    throw new BadRequestException('A data inicial não pode ser depois da data final');
  }
  if (daysInPeriod(dateFrom, dateTo) > MAX_PERIOD_DAYS) {
    throw new BadRequestException(`O período pode ter no máximo ${MAX_PERIOD_DAYS} dias`);
  }
}

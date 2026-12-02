import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { and, asc, eq, gte, inArray, lte, ne, sql } from 'drizzle-orm';
import type { PgUpdateSetSource } from 'drizzle-orm/pg-core';
import type { SessionUser } from '../auth/types/jwt-payload';
import { paginationMeta } from '../common/dto/pagination.dto';
import { addMinutes, toHHMM } from '../common/time';
import { emptyToNull } from '../common/transforms';
import { localDateTime } from '../common/validators/date-time';
import { isoDayOfWeek } from '../common/week-days';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { isExclusionViolation, isForeignKeyViolation } from '../db/pg-errors';
import { afterCommit, runInTransaction } from '../db/transaction';
import {
  appointments,
  customers,
  professionals,
  professionalSpecialties,
  services,
  users,
} from '../db/schema';
import type { AppointmentStatus } from '../db/schema';
import { addAuditNote } from '../audit/audit-notes';
import { AuditService } from '../audit/audit.service';
import {
  ACTIVE_STATUSES,
  canChangeStatus,
  EDITABLE_STATUSES,
  PROFESSIONAL_STATUSES,
  STATUS_LABELS,
} from './appointment-status';
import {
  AppointmentEvents,
  type AppointmentCreatedEvent,
  type AppointmentStatusChangedEvent,
  type AppointmentUpdatedEvent,
} from './appointment.events';
import type { CreateAppointmentDto, UpdateAppointmentDto } from './dto/appointment-input.dto';
import type {
  AppointmentListResponseDto,
  AppointmentResponseDto,
} from './dto/appointment-response.dto';
import type { ListAppointmentsQueryDto } from './dto/list-appointments-query.dto';
import { workDayHours } from '../professional/work-day-hours';
import type { AvailableSlotsQueryDto, AvailableSlotsResponseDto } from './dto/available-slots.dto';
import { candidateSlots, describeRanges, fitsAnyRange, minutesOfDay } from './work-hours';

const NOT_FOUND = 'Agendamento não encontrado';
const TIME_TAKEN = 'O profissional já tem um agendamento nesse horário';

/** Where and when an appointment happens: what the booking rules check. */
interface Booking {
  customerId: string;
  serviceId: string;
  professionalId: string;
  date: string;
  startTime: string;
}

/**
 * Appointments (RF of scheduling). ADMIN and RECEPTIONIST manage every appointment; a
 * PROFESSIONAL sees only their own and moves them to IN_PROGRESS, COMPLETED or NO_SHOW.
 * Appointments are never deleted: they are canceled.
 */
@Injectable()
export class AppointmentService {
  private readonly logger = new Logger(AppointmentService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    private readonly config: ConfigService,
    private readonly events: EventEmitter2,
    private readonly audit: AuditService,
  ) {}

  async create(dto: CreateAppointmentDto, user: SessionUser): Promise<AppointmentResponseDto> {
    const { durationMinutes, price } = await this.checkBooking(dto, { requireActiveService: true });

    const [created] = await this.save(() =>
      this.db
        .insert(appointments)
        .values({
          customerId: dto.customerId,
          serviceId: dto.serviceId,
          professionalId: dto.professionalId,
          date: dto.date,
          startTime: dto.startTime,
          durationMinutes,
          price,
          notes: emptyToNull(dto.notes) ?? null,
        })
        .returning({ id: appointments.id }),
    );
    const appointment = await this.findById(created.id);
    // Only once saved for good: no notification about an appointment that was rolled back
    afterCommit(() =>
      this.events.emit(AppointmentEvents.CREATED, {
        appointment,
        actorUserId: user.sub,
      } satisfies AppointmentCreatedEvent),
    );
    return appointment;
  }

  /** Paginated list ordered by date and time, with filters. Professionals see only their own. */
  async findAll(
    query: ListAppointmentsQueryDto,
    user: SessionUser,
  ): Promise<AppointmentListResponseDto> {
    const { date, dateFrom, dateTo, customerId, serviceId, status, page, limit } = query;
    if (dateFrom && dateTo && dateFrom > dateTo) {
      throw new BadRequestException('dateFrom não pode ser depois de dateTo');
    }

    let professionalId = query.professionalId;
    if (user.role === 'PROFESSIONAL') {
      professionalId = await this.ownProfessionalId(user);
      if (!professionalId) return { data: [], meta: paginationMeta(page, limit, 0) };
    }

    const where = and(
      date ? eq(appointments.date, date) : undefined,
      dateFrom ? gte(appointments.date, dateFrom) : undefined,
      dateTo ? lte(appointments.date, dateTo) : undefined,
      professionalId ? eq(appointments.professionalId, professionalId) : undefined,
      customerId ? eq(appointments.customerId, customerId) : undefined,
      serviceId ? eq(appointments.serviceId, serviceId) : undefined,
      status ? eq(appointments.status, status) : undefined,
    );

    const [total, rows] = await Promise.all([
      this.db.$count(appointments, where),
      this.selectWithNames()
        .where(where)
        .orderBy(asc(appointments.date), asc(appointments.startTime), asc(appointments.id))
        .limit(limit)
        .offset((page - 1) * limit),
    ]);
    return {
      data: rows.map((row) => this.toResponse(row)),
      meta: paginationMeta(page, limit, total),
    };
  }

  /** A professional only sees their own appointments (404 for the others). */
  async findOne(id: string, user: SessionUser): Promise<AppointmentResponseDto> {
    const appointment = await this.findById(id);
    if (
      user.role === 'PROFESSIONAL' &&
      appointment.professional.id !== (await this.ownProfessionalId(user))
    ) {
      throw new NotFoundException(NOT_FOUND);
    }
    return appointment;
  }

  /** Edits a SCHEDULED or CONFIRMED appointment, checking the booking rules again. */
  async update(
    id: string,
    dto: UpdateAppointmentDto,
    user: SessionUser,
  ): Promise<AppointmentResponseDto> {
    const current = await this.findRaw(id);
    if (!EDITABLE_STATUSES.includes(current.status)) {
      throw new BadRequestException(
        `Só é possível editar agendamentos com status Agendado ou Confirmado ` +
          `(este está ${STATUS_LABELS[current.status]})`,
      );
    }

    const changes: PgUpdateSetSource<typeof appointments> = {};
    if (dto.customerId !== undefined) changes.customerId = dto.customerId;
    if (dto.serviceId !== undefined) changes.serviceId = dto.serviceId;
    if (dto.professionalId !== undefined) changes.professionalId = dto.professionalId;
    if (dto.date !== undefined) changes.date = dto.date;
    if (dto.startTime !== undefined) changes.startTime = dto.startTime;
    if (dto.notes !== undefined) changes.notes = emptyToNull(dto.notes);
    if (Object.keys(changes).length === 0) {
      throw new BadRequestException('Informe ao menos um campo para atualizar');
    }

    const booking: Booking = {
      customerId: dto.customerId ?? current.customerId,
      serviceId: dto.serviceId ?? current.serviceId,
      professionalId: dto.professionalId ?? current.professionalId,
      date: dto.date ?? current.date,
      startTime: dto.startTime ?? toHHMM(current.startTime),
    };
    const serviceChanged = dto.serviceId !== undefined && dto.serviceId !== current.serviceId;
    const rescheduled = [dto.serviceId, dto.professionalId, dto.date, dto.startTime].some(
      (value) => value !== undefined,
    );

    if (rescheduled) {
      const fromService = await this.checkBooking(booking, {
        excludeId: id,
        requireActiveService: serviceChanged,
        // Same service: keeps the duration copied when it was booked
        durationMinutes: serviceChanged ? undefined : current.durationMinutes,
      });
      if (serviceChanged) {
        changes.durationMinutes = fromService.durationMinutes;
        changes.price = fromService.price;
      }
    } else if (dto.customerId !== undefined) {
      await this.assertCustomerExists(dto.customerId);
    }

    const before = await this.findById(id);
    const [updated] = await this.save(() =>
      this.db
        .update(appointments)
        .set(changes)
        .where(and(eq(appointments.id, id), inArray(appointments.status, EDITABLE_STATUSES)))
        .returning({ id: appointments.id }),
    );
    if (!updated) {
      throw new ConflictException(
        'O agendamento mudou de status enquanto era editado. Tente de novo',
      );
    }
    const after = await this.findById(id);
    afterCommit(() =>
      this.events.emit(AppointmentEvents.UPDATED, {
        before,
        after,
        actorUserId: user.sub,
      } satisfies AppointmentUpdatedEvent),
    );
    return after;
  }

  /** Moves the appointment along its flow (see appointment-status.ts). */
  async updateStatus(
    id: string,
    status: AppointmentStatus,
    user: SessionUser,
  ): Promise<AppointmentResponseDto> {
    const current = await this.findRaw(id);

    // Someone else's appointment doesn't exist for a professional (404 before anything else)
    if (
      user.role === 'PROFESSIONAL' &&
      current.professionalId !== (await this.ownProfessionalId(user))
    ) {
      throw new NotFoundException(NOT_FOUND);
    }
    if (user.role === 'PROFESSIONAL' && !PROFESSIONAL_STATUSES.includes(status)) {
      throw new ForbiddenException(
        'Profissionais só podem marcar os próprios agendamentos como Em andamento, Concluído ' +
          'ou Não compareceu',
      );
    }
    if (!canChangeStatus(current.status, status)) {
      throw new BadRequestException(
        `Não é possível mudar o status de ${STATUS_LABELS[current.status]} para ${STATUS_LABELS[status]}`,
      );
    }
    // Manual start (besides the automatic one, RN40) only on the appointment's day: early, or
    // when the job failed. Another day is almost certainly the wrong appointment
    if (status === 'IN_PROGRESS' && current.date !== this.now().date) {
      throw new BadRequestException(
        'O atendimento só pode ser iniciado manualmente no dia do agendamento',
      );
    }
    // No-show only once the start time has come; before it, a customer who won't come is a
    // cancellation (so a professional can't free their agenda in advance, RN14)
    if (status === 'NO_SHOW' && !this.hasStarted(current.date, current.startTime)) {
      throw new BadRequestException(
        'Não compareceu só pode ser marcado a partir do horário de início do agendamento. ' +
          'Antes disso, cancele o agendamento',
      );
    }

    // Only if nobody changed the status in between
    const [updated] = await this.db
      .update(appointments)
      .set({ status })
      .where(and(eq(appointments.id, id), eq(appointments.status, current.status)))
      .returning({ id: appointments.id });
    if (!updated) {
      throw new ConflictException(
        'O status do agendamento mudou enquanto era alterado. Tente de novo',
      );
    }
    // The audit entry already shows the new status (from the response): add the one it had
    // before (RF23-NF05)
    addAuditNote(`status anterior: ${STATUS_LABELS[current.status]}`);
    const appointment = await this.findById(id);
    afterCommit(() =>
      this.events.emit(AppointmentEvents.STATUS_CHANGED, {
        appointment,
        from: current.status,
        to: status,
        actorUserId: user.sub,
        actorRole: user.role,
      } satisfies AppointmentStatusChangedEvent),
    );
    return appointment;
  }

  /**
   * RN40: moves every CONFIRMED appointment whose start time has been reached (in the salon's
   * time zone) to IN_PROGRESS, and returns how many. Run every minute by AppointmentScheduler.
   *
   * A single UPDATE ... WHERE status = 'CONFIRMED' changes each appointment once, even with
   * several instances of the API running the job at the same time: only the instance whose
   * UPDATE changed the row gets it back, so events and audit entries are not duplicated.
   *
   * The UPDATE and the audit entries are saved in one transaction: if an entry can't be
   * recorded, nothing changes and the next run tries again. Events go out after the commit.
   */
  async startDue(): Promise<number> {
    const now = this.now();
    return runInTransaction(this.db, async () => {
      const started = await this.db
        .update(appointments)
        .set({ status: 'IN_PROGRESS' })
        .where(
          and(
            eq(appointments.status, 'CONFIRMED'),
            sql`(${appointments.date} + ${appointments.startTime}) <= (${now.date}::date + ${now.time}::time)`,
          ),
        )
        .returning({ id: appointments.id });

      for (const { id } of started) {
        const appointment = await this.findById(id);
        afterCommit(() =>
          this.events.emit(AppointmentEvents.STATUS_CHANGED, {
            appointment,
            from: 'CONFIRMED',
            to: 'IN_PROGRESS',
            actorUserId: null,
            actorRole: null,
          } satisfies AppointmentStatusChangedEvent),
        );
        // Same description as the manual status change, marked as made by the system
        await this.audit.record({
          userId: null,
          module: 'Agendamentos',
          action: 'Alterar status',
          description:
            `${appointment.customer.name} — ${appointment.service.name}, ` +
            `${appointment.date} ${appointment.startTime} (${appointment.id}) — ` +
            `novo status: ${STATUS_LABELS.IN_PROGRESS} (automático) — ` +
            `status anterior: ${STATUS_LABELS.CONFIRMED}`,
        });
      }
      return started.length;
    });
  }

  /**
   * RN37: the times a service can be booked with a professional on a day. Candidates go every
   * 30 minutes from the start of each of the day's ranges where the whole service fits in that
   * range. RF19-NF04: all of them are returned; `available` is false when the time overlaps an
   * active appointment or has already passed, so the screen shows it as taken instead of hiding
   * it. A day the professional doesn't work has no slots. Only ADMIN and RECEPTIONIST call it
   * (@Roles on the route), since they are the ones who book.
   */
  async availableSlots(query: AvailableSlotsQueryDto): Promise<AvailableSlotsResponseDto> {
    const { professionalId } = query;
    if (!professionalId) throw new BadRequestException('Informe o profissional (professionalId)');

    const { durationMinutes } = await this.checkProfessionalAndService(
      professionalId,
      query.serviceId,
      true,
    );
    const empty = { date: query.date, professionalId, serviceId: query.serviceId, durationMinutes };

    const hours = await workDayHours(this.db, professionalId, isoDayOfWeek(query.date));
    if (!hours) return { ...empty, workDay: false, timeRanges: [], slots: [] };

    const busy = await this.db
      .select({ startTime: appointments.startTime, durationMinutes: appointments.durationMinutes })
      .from(appointments)
      .where(
        and(
          eq(appointments.professionalId, professionalId),
          eq(appointments.date, query.date),
          inArray(appointments.status, ACTIVE_STATUSES),
          query.ignoreAppointmentId ? ne(appointments.id, query.ignoreAppointmentId) : undefined,
        ),
      );
    const taken = busy.map((a) => {
      const start = minutesOfDay(a.startTime);
      return { start, end: start + a.durationMinutes };
    });

    const now = this.now();
    const slots = candidateSlots(hours.ranges, durationMinutes).map((start) => {
      const from = minutesOfDay(start);
      const to = from + durationMinutes;
      const passed = `${query.date} ${start}` < `${now.date} ${now.time}`;
      // Overlap test with "[)" ends, like the appointments_no_overlap constraint
      const busy = taken.some((t) => from < t.end && t.start < to);
      return {
        startTime: start,
        endTime: addMinutes(start, durationMinutes),
        available: !passed && !busy,
      };
    });

    return {
      ...empty,
      workDay: true,
      timeRanges: hours.ranges.map((r) => ({ startTime: toHHMM(r.start), endTime: toHHMM(r.end) })),
      slots,
    };
  }

  /** Whether the appointment's start time has come, in the salon's time zone. */
  private hasStarted(date: string, startTime: string): boolean {
    const now = this.now();
    return `${date} ${toHHMM(startTime)}` <= `${now.date} ${now.time}`;
  }

  /** The salon's current date and time (APP_TIME_ZONE). */
  now(): { date: string; time: string } {
    return localDateTime(this.config.getOrThrow<string>('APP_TIME_ZONE'));
  }

  /**
   * Booking rules: the customer exists; the service exists (and is active, when chosen now);
   * the professional exists, is active, has the service's specialty, works that weekday and the
   * whole appointment fits in ONE of their time ranges for the day (their own ranges or the
   * default shift's, RN26/RN29); the date and time aren't in the past; and the professional is
   * free for the whole duration.
   * Returns the service's duration and price, which the appointment copies.
   */
  private async checkBooking(
    booking: Booking,
    options: { excludeId?: string; requireActiveService: boolean; durationMinutes?: number },
  ): Promise<{ durationMinutes: number; price: number }> {
    const [customer, service] = await Promise.all([
      this.db
        .select({ id: customers.id })
        .from(customers)
        .where(eq(customers.id, booking.customerId))
        .limit(1),
      this.checkProfessionalAndService(
        booking.professionalId,
        booking.serviceId,
        options.requireActiveService,
      ),
    ]);
    if (!customer.length) throw new BadRequestException('O cliente informado não existe');

    const now = this.now();
    if (`${booking.date} ${booking.startTime}` < `${now.date} ${now.time}`) {
      throw new BadRequestException('Não é possível agendar em uma data ou horário que já passou');
    }

    const durationMinutes = options.durationMinutes ?? service.durationMinutes;
    const [hours, conflict] = await Promise.all([
      workDayHours(this.db, booking.professionalId, isoDayOfWeek(booking.date)),
      this.db
        .select({ id: appointments.id })
        .from(appointments)
        .where(
          and(
            eq(appointments.professionalId, booking.professionalId),
            inArray(appointments.status, ACTIVE_STATUSES),
            options.excludeId ? ne(appointments.id, options.excludeId) : undefined,
            // Same overlap test as the "appointments_no_overlap" constraint (migration 0011)
            sql`tsrange(${appointments.date} + ${appointments.startTime}, ${appointments.date} + ${appointments.startTime} + make_interval(mins => ${appointments.durationMinutes}), '[)')
              && tsrange(${booking.date}::date + ${booking.startTime}::time, ${booking.date}::date + ${booking.startTime}::time + make_interval(mins => ${durationMinutes}::int), '[)')`,
          ),
        )
        .limit(1),
    ]);

    if (!hours) {
      throw new BadRequestException('O profissional não atende neste dia da semana');
    }
    if (!fitsAnyRange(booking.startTime, durationMinutes, hours.ranges)) {
      const which = hours.ranges.length === 1 ? 'da jornada' : 'das faixas de horário';
      throw new BadRequestException(
        `O horário fica fora ${which} do profissional neste dia ` +
          `(${describeRanges(hours.ranges)}). O atendimento precisa caber inteiro em uma faixa`,
      );
    }
    if (conflict.length) throw new ConflictException(TIME_TAKEN);

    return { durationMinutes: service.durationMinutes, price: service.price };
  }

  /**
   * The rules about who and what: the service exists (and is active, when asked); the
   * professional exists, still has the PROFESSIONAL role, is active and has the service's
   * specialty (400 otherwise). Returns the
   * service's duration and price.
   */
  private async checkProfessionalAndService(
    professionalId: string,
    serviceId: string,
    requireActiveService: boolean,
  ): Promise<{ durationMinutes: number; price: number }> {
    const [service, professional] = await Promise.all([
      this.db
        .select({
          active: services.active,
          specialtyId: services.specialtyId,
          durationMinutes: services.durationMinutes,
          price: services.price,
        })
        .from(services)
        .where(eq(services.id, serviceId))
        .limit(1),
      this.db
        .select({ active: users.active, role: users.role })
        .from(professionals)
        .innerJoin(users, eq(professionals.userId, users.id))
        .where(eq(professionals.id, professionalId))
        .limit(1),
    ]);

    if (!service.length) throw new BadRequestException('O serviço informado não existe');
    if (requireActiveService && !service[0].active) {
      throw new BadRequestException('O serviço informado está inativo');
    }
    if (!professional.length) {
      // A common integration mistake: sending the user id instead of professional.id
      const [isUserId] = await this.db
        .select({ id: professionals.id })
        .from(professionals)
        .where(eq(professionals.userId, professionalId))
        .limit(1);
      throw new BadRequestException(
        isUserId
          ? 'O ID informado é do usuário, não do perfil profissional. Use professional.id'
          : 'O profissional informado não existe',
      );
    }
    // The profile row stays when the user's role changes (past appointments point to it), so
    // being a professional is decided by the role: an ex-professional takes no new bookings
    if (professional[0].role !== 'PROFESSIONAL') {
      throw new BadRequestException('O usuário informado não tem mais o perfil Profissional');
    }
    if (!professional[0].active)
      throw new BadRequestException('O profissional informado está inativo');

    const [hasSpecialty] = await this.db
      .select({ id: professionalSpecialties.specialtyId })
      .from(professionalSpecialties)
      .where(
        and(
          eq(professionalSpecialties.professionalId, professionalId),
          eq(professionalSpecialties.specialtyId, service[0].specialtyId),
        ),
      )
      .limit(1);
    if (!hasSpecialty) {
      throw new BadRequestException('O profissional não tem a especialidade exigida pelo serviço');
    }
    return { durationMinutes: service[0].durationMinutes, price: service[0].price };
  }

  private async assertCustomerExists(customerId: string): Promise<void> {
    const [customer] = await this.db
      .select({ id: customers.id })
      .from(customers)
      .where(eq(customers.id, customerId))
      .limit(1);
    if (!customer) throw new BadRequestException('O cliente informado não existe');
  }

  /** The professional profile id of the logged-in user (null when they have none). */
  private async ownProfessionalId(user: SessionUser): Promise<string | undefined> {
    const [row] = await this.db
      .select({ id: professionals.id })
      .from(professionals)
      .where(eq(professionals.userId, user.sub))
      .limit(1);
    return row?.id;
  }

  private async findRaw(id: string) {
    const [appointment] = await this.db
      .select()
      .from(appointments)
      .where(eq(appointments.id, id))
      .limit(1);
    if (!appointment) throw new NotFoundException(NOT_FOUND);
    return appointment;
  }

  private async findById(id: string): Promise<AppointmentResponseDto> {
    const [row] = await this.selectWithNames().where(eq(appointments.id, id)).limit(1);
    if (!row) throw new NotFoundException(NOT_FOUND);
    return this.toResponse(row);
  }

  /** The appointment with the names of its customer, service and professional. */
  private selectWithNames() {
    return this.db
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
      .$dynamic();
  }

  private toResponse(
    row: Omit<AppointmentResponseDto, 'endTime'> & { startTime: string },
  ): AppointmentResponseDto {
    const startTime = toHHMM(row.startTime);
    return {
      ...row,
      startTime,
      endTime: addMinutes(startTime, row.durationMinutes),
    };
  }

  /**
   * Runs an insert/update, translating what another request may have changed in between:
   * the professional's time was taken (409) or the customer/service/professional was deleted
   * (400).
   */
  private async save<T>(write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if (isExclusionViolation(error)) throw new ConflictException(TIME_TAKEN);
      if (isForeignKeyViolation(error)) {
        throw new BadRequestException(
          'O cliente, o serviço ou o profissional informado não existe',
        );
      }
      throw error;
    }
  }
}

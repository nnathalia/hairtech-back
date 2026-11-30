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
import { emptyToNull } from '../common/transforms';
import { localDateTime } from '../common/validators/date-time';
import { isoDayOfWeek } from '../common/week-days';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { isExclusionViolation, isForeignKeyViolation } from '../db/pg-errors';
import {
  appointments,
  customers,
  professionals,
  professionalSpecialties,
  defaultShifts,
  services,
  users,
  workSchedules,
} from '../db/schema';
import type { AppointmentStatus } from '../db/schema';
import { AuditService } from '../audit/audit.service';
import {
  ACTIVE_STATUSES,
  AUTOMATIC_STATUSES,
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
import { fitsWorkHours } from './work-hours';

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

/** "14:30:00" (Postgres time) -> "14:30"; "14:30" + 45 min -> "15:15" (wraps past midnight). */
const toHHMM = (time: string) => time.slice(0, 5);
function addMinutes(time: string, minutes: number): string {
  const [hours, mins] = time.split(':').map(Number);
  const total = (hours * 60 + mins + minutes) % (24 * 60);
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/**
 * Appointments (RF of scheduling). ADMIN and RECEPTIONIST manage every appointment; a
 * PROFESSIONAL sees only their own and moves them to COMPLETED or NO_SHOW.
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
    this.events.emit(AppointmentEvents.CREATED, {
      appointment,
      actorUserId: user.sub,
    } satisfies AppointmentCreatedEvent);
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
    this.events.emit(AppointmentEvents.UPDATED, {
      before,
      after,
      actorUserId: user.sub,
    } satisfies AppointmentUpdatedEvent);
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
    // Same answer for every profile: nobody chooses In progress (RN40)
    if (AUTOMATIC_STATUSES.includes(status)) {
      throw new BadRequestException(
        'O status Em andamento é atribuído automaticamente no horário de início do agendamento',
      );
    }
    if (user.role === 'PROFESSIONAL' && !PROFESSIONAL_STATUSES.includes(status)) {
      throw new ForbiddenException(
        'Profissionais só podem marcar os próprios agendamentos como Concluído ou Não compareceu',
      );
    }
    if (!canChangeStatus(current.status, status)) {
      throw new BadRequestException(
        `Não é possível mudar o status de ${STATUS_LABELS[current.status]} para ${STATUS_LABELS[status]}`,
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
    const appointment = await this.findById(id);
    this.events.emit(AppointmentEvents.STATUS_CHANGED, {
      appointment,
      from: current.status,
      to: status,
      actorUserId: user.sub,
    } satisfies AppointmentStatusChangedEvent);
    return appointment;
  }

  /**
   * RN40: moves every CONFIRMED appointment whose start time has been reached (in the salon's
   * time zone) to IN_PROGRESS, and returns how many. Run every minute by AppointmentScheduler.
   *
   * A single UPDATE ... WHERE status = 'CONFIRMED' changes each appointment once, even with
   * several instances of the API running the job at the same time: only the instance whose
   * UPDATE changed the row gets it back, so events and audit entries are not duplicated.
   */
  async startDue(): Promise<number> {
    const now = this.now();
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

    // The UPDATE is already saved: one appointment failing here must not cost the others
    // their event and audit entry
    for (const { id } of started) {
      try {
        const appointment = await this.findById(id);
        this.events.emit(AppointmentEvents.STATUS_CHANGED, {
          appointment,
          from: 'CONFIRMED',
          to: 'IN_PROGRESS',
          actorUserId: null,
        } satisfies AppointmentStatusChangedEvent);
        // Same description as the manual status change, marked as made by the system
        await this.audit.record({
          userId: null,
          module: 'Agendamentos',
          action: 'Alterar status',
          description:
            `${appointment.customer.name} — ${appointment.service.name}, ` +
            `${appointment.date} ${appointment.startTime} (${appointment.id}) — ` +
            `novo status: ${STATUS_LABELS.IN_PROGRESS} (automático)`,
        });
      } catch (error) {
        // Only the id: the appointment carries customer names, which stay out of the logs
        this.logger.error(
          `Agendamento ${id} iniciado, mas o evento ou a auditoria falhou`,
          error instanceof Error ? error.stack : undefined,
        );
      }
    }
    return started.length;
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
   * whole appointment fits in their hours for the day (own hours or the default shift's);
   * the date and time aren't in the past; and the professional is free for the whole duration.
   * Returns the service's duration and price, which the appointment copies.
   */
  private async checkBooking(
    booking: Booking,
    options: { excludeId?: string; requireActiveService: boolean; durationMinutes?: number },
  ): Promise<{ durationMinutes: number; price: number }> {
    const [customer, service, professional] = await Promise.all([
      this.db
        .select({ id: customers.id })
        .from(customers)
        .where(eq(customers.id, booking.customerId))
        .limit(1),
      this.db
        .select({
          active: services.active,
          specialtyId: services.specialtyId,
          durationMinutes: services.durationMinutes,
          price: services.price,
        })
        .from(services)
        .where(eq(services.id, booking.serviceId))
        .limit(1),
      this.db
        .select({ active: users.active })
        .from(professionals)
        .innerJoin(users, eq(professionals.userId, users.id))
        .where(eq(professionals.id, booking.professionalId))
        .limit(1),
    ]);

    if (!customer.length) throw new BadRequestException('O cliente informado não existe');
    if (!service.length) throw new BadRequestException('O serviço informado não existe');
    if (options.requireActiveService && !service[0].active) {
      throw new BadRequestException('O serviço informado está inativo');
    }
    if (!professional.length) {
      // A common integration mistake: sending the user id instead of professional.id
      const [isUserId] = await this.db
        .select({ id: professionals.id })
        .from(professionals)
        .where(eq(professionals.userId, booking.professionalId))
        .limit(1);
      throw new BadRequestException(
        isUserId
          ? 'O ID informado é do usuário, não do perfil profissional. Use professional.id'
          : 'O profissional informado não existe',
      );
    }
    if (!professional[0].active)
      throw new BadRequestException('O profissional informado está inativo');

    const now = this.now();
    if (`${booking.date} ${booking.startTime}` < `${now.date} ${now.time}`) {
      throw new BadRequestException('Não é possível agendar em uma data ou horário que já passou');
    }

    const durationMinutes = options.durationMinutes ?? service[0].durationMinutes;
    const [hasSpecialty, worksThatDay, conflict] = await Promise.all([
      this.db
        .select({ id: professionalSpecialties.specialtyId })
        .from(professionalSpecialties)
        .where(
          and(
            eq(professionalSpecialties.professionalId, booking.professionalId),
            eq(professionalSpecialties.specialtyId, service[0].specialtyId),
          ),
        )
        .limit(1),
      // The day's hours: its own, or else those of the default shift it uses
      this.db
        .select({
          start: sql<string>`coalesce(${workSchedules.startTime}, ${defaultShifts.startTime})`,
          end: sql<string>`coalesce(${workSchedules.endTime}, ${defaultShifts.endTime})`,
        })
        .from(workSchedules)
        .leftJoin(defaultShifts, eq(workSchedules.defaultShiftId, defaultShifts.id))
        .where(
          and(
            eq(workSchedules.professionalId, booking.professionalId),
            eq(workSchedules.dayOfWeek, isoDayOfWeek(booking.date)),
          ),
        )
        .limit(1),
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

    if (!hasSpecialty.length) {
      throw new BadRequestException('O profissional não tem a especialidade exigida pelo serviço');
    }
    if (!worksThatDay.length) {
      throw new BadRequestException('O profissional não atende neste dia da semana');
    }
    const { start, end } = worksThatDay[0];
    if (!fitsWorkHours(booking.startTime, durationMinutes, start, end)) {
      throw new BadRequestException(
        `O horário fica fora da jornada do profissional neste dia ` +
          `(${toHHMM(start)} às ${toHHMM(end)})`,
      );
    }
    if (conflict.length) throw new ConflictException(TIME_TAKEN);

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

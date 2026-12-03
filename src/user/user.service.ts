import {
  BadRequestException,
  ConflictException,
  HttpStatus,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { hash } from 'bcryptjs';
import { and, asc, eq, inArray, or, sql } from 'drizzle-orm';
import type { PgUpdateSetSource } from 'drizzle-orm/pg-core';
import { randomBytes } from 'node:crypto';
import { AccessTokenService } from '../access-token/access-token.service';
import { BCRYPT_ROUNDS } from '../auth/password/password-policy';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { isForeignKeyViolation, isUniqueViolation, pgConstraint } from '../db/pg-errors';
import { PaginationQueryDto, paginationMeta } from '../common/dto/pagination.dto';
import { toHHMM } from '../common/time';
import { localDateTime } from '../common/validators/date-time';
import { AccountMailService } from '../mail/account-mail.service';
import { appointments, customers, professionals, services, users } from '../db/schema';
import type { User, UserRole } from '../db/schema';
import { addAuditNote } from '../audit/audit-notes';
import type { CreateProfessionalDto } from '../professional/dto/professional-input.dto';
import { ProfessionalService } from '../professional/professional.service';
import { CreateUserDto } from './dto/create-user.dto';
import {
  UpcomingAppointmentDto,
  UserConflictResponseDto,
} from './dto/upcoming-appointments-conflict.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import {
  CreateUserResponseDto,
  toUserResponse,
  UserListResponseDto,
  UserResponseDto,
} from './dto/user-response.dto';

/** Bumps users.session_version, which invalidates every login token issued before. */
const NEXT_SESSION_VERSION = sql`${users.sessionVersion} + 1`;

/** Unique constraint of users.email (Drizzle's default name for .unique()). */
const EMAIL_UNIQUE = 'users_email_unique';

const ONLY_PROFESSIONALS =
  'Especialidades e dias de atendimento são só para usuários com perfil Profissional';

const PROFESSIONAL_DATA_REQUIRED =
  'Para mudar o perfil para Profissional, informe as especialidades e os dias de atendimento ' +
  '(campo professional, com specialtyIds e workDays)';

/** Names of the roles shown to the user (audit trail). */
const ROLE_LABELS: Record<UserRole, string> = {
  ADMIN: 'Administrador',
  RECEPTIONIST: 'Recepcionista',
  PROFESSIONAL: 'Profissional',
};

@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    private readonly accessTokenService: AccessTokenService,
    private readonly config: ConfigService,
    private readonly professionalService: ProfessionalService,
    private readonly accountMail: AccountMailService,
  ) {}

  /** The user as the API returns it, with the professional profile when they have one. */
  async toResponse(user: User): Promise<UserResponseDto> {
    if (user.role !== 'PROFESSIONAL') return toUserResponse(user);
    const profiles = await this.professionalService.findByUserIds([user.id]);
    return toUserResponse(user, profiles.get(user.id) ?? null);
  }

  async findByEmail(email: string): Promise<User | null> {
    const [user] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    return user ?? null;
  }

  async findById(id: string): Promise<User | null> {
    const [user] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return user ?? null;
  }

  /** Paginated list in alphabetical order; only the page's professionals have their profile loaded. */
  async findAll({ page, limit }: PaginationQueryDto): Promise<UserListResponseDto> {
    const [total, rows] = await Promise.all([
      this.db.$count(users),
      this.db
        .select()
        .from(users)
        .orderBy(asc(users.name), asc(users.id))
        .limit(limit)
        .offset((page - 1) * limit),
    ]);
    const profiles = await this.professionalService.findByUserIds(
      rows.filter((u) => u.role === 'PROFESSIONAL').map((u) => u.id),
    );
    return {
      data: rows.map((u) => toUserResponse(u, profiles.get(u.id) ?? null)),
      meta: paginationMeta(page, limit, total),
    };
  }

  /**
   * Creates the user and, for a PROFESSIONAL, their specialties and work days, all in one
   * transaction: either everything is saved or nothing is. The first-access link is e-mailed
   * after the commit; if sending fails the user stays created, and the admins are notified to
   * resend it (POST /users/:id/first-access-link).
   */
  async create(dto: CreateUserDto, currentUserId: string): Promise<CreateUserResponseDto> {
    if (dto.role !== 'PROFESSIONAL' && dto.professional !== undefined) {
      throw new BadRequestException(ONLY_PROFESSIONALS);
    }
    if (await this.findByEmail(dto.email)) {
      throw new ConflictException('E-mail já cadastrado');
    }
    await this.professionalService.assertSpecialtiesExist(dto.professional?.specialtyIds);

    // Random password: the user can only sign in after setting their own on first access
    const passwordHash = await hash(randomBytes(32).toString('hex'), BCRYPT_ROUNDS);

    const created = await this.saveOrConflict(() =>
      this.db.transaction(async (tx) => {
        const [user] = await tx
          .insert(users)
          .values({ name: dto.name, email: dto.email, role: dto.role, passwordHash })
          .returning();
        if (dto.professional) {
          await this.professionalService.create(tx, user.id, dto.professional);
        }
        return user;
      }),
    );

    const token = await this.accessTokenService.generate(created.id, 'FIRST_ACCESS');
    this.accountMail.sendFirstAccessInBackground(created, token, currentUserId);

    const response: CreateUserResponseDto = { user: await this.toResponse(created) };
    if (this.config.get('NODE_ENV') === 'development') {
      response.firstAccessToken = token;
    }
    return response;
  }

  /**
   * Generates a new first-access link and e-mails it, invalidating the previous one. Only for
   * an active user who hasn't set a password yet. Waits for the e-mail: if it can't be sent,
   * the request fails (503) and, since it runs in the route's transaction, the previous link
   * keeps working.
   */
  async resendFirstAccessLink(id: string): Promise<void> {
    const user = await this.findById(id);
    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }
    if (!user.active) {
      throw new ConflictException(
        'Usuário inativo. Ative o usuário antes de reenviar o link de primeiro acesso.',
      );
    }
    if (user.passwordSetAt) {
      throw new ConflictException(
        'Este usuário já definiu a senha. Para trocá-la, ele pode usar "Esqueci minha senha".',
      );
    }

    const token = await this.accessTokenService.generate(user.id, 'FIRST_ACCESS');
    try {
      await this.accountMail.sendFirstAccess(user, token);
    } catch (error) {
      this.logger.error(
        `Não foi possível reenviar o link de primeiro acesso do usuário ${user.id}`,
        error instanceof Error ? error.stack : String(error),
      );
      throw new ServiceUnavailableException(
        'Não foi possível enviar o e-mail agora. Tente novamente em alguns minutos.',
      );
    }
  }

  /** Sets a new password and signs the user out everywhere (older login tokens stop working). */
  async updatePassword(id: string, passwordHash: string): Promise<void> {
    await this.db
      .update(users)
      .set({ passwordHash, passwordSetAt: new Date(), sessionVersion: NEXT_SESSION_VERSION })
      .where(eq(users.id, id));
  }

  /**
   * Edits name, e-mail, status (active), access profile (role, RN31) and, for a PROFESSIONAL,
   * their specialties and work days (each list sent replaces the current one). The password is
   * never set here (RN03).
   * Deactivating revokes the user's pending first-access and password-reset tokens and blocks
   * sign-in right away, since the JWT guard checks "active" on every request. A professional
   * with upcoming appointments can't be deactivated (RN38).
   * Changing the role: never the admin's own; to PROFESSIONAL, the profile from before is
   * reused or, without one, created from `professional` (specialties and work days required);
   * from PROFESSIONAL, not while there are upcoming appointments (same rule as deactivating),
   * and the profile row stays (past appointments point to it). Older login tokens stop working.
   */
  async update(id: string, dto: UpdateUserDto, currentUserId: string): Promise<UserResponseDto> {
    const { name, email, active, role, professional } = dto;
    const professionalChanges =
      professional?.specialtyIds !== undefined || professional?.workDays !== undefined;
    if ([name, email, active, role].every((value) => value === undefined) && !professionalChanges) {
      throw new BadRequestException('Informe ao menos um campo para atualizar');
    }
    if (active === false) {
      this.assertNotSelf(id, currentUserId, 'Você não pode inativar a sua própria conta');
    }

    const user = await this.findById(id);
    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }
    const roleChanged = role !== undefined && role !== user.role;
    if (roleChanged) {
      this.assertNotSelf(id, currentUserId, 'Você não pode alterar o seu próprio perfil de acesso');
    }
    const finalRole = role ?? user.role;
    if (professional !== undefined && finalRole !== 'PROFESSIONAL') {
      throw new BadRequestException(ONLY_PROFESSIONALS);
    }
    // To PROFESSIONAL: without a profile from before, it's created like in POST /users
    const newProfile =
      roleChanged &&
      finalRole === 'PROFESSIONAL' &&
      !(await this.professionalService.hasProfile(id))
        ? this.requiredProfessionalData(professional)
        : undefined;
    if (email !== undefined && email !== user.email && (await this.findByEmail(email))) {
      throw new ConflictException('E-mail já cadastrado');
    }
    if (roleChanged && user.role === 'PROFESSIONAL') {
      await this.assertNoUpcomingAppointments(id, 'deixar o perfil Profissional');
    } else if (active === false && user.active && user.role === 'PROFESSIONAL') {
      await this.assertNoUpcomingAppointments(id, 'ser inativado');
    }
    if (professionalChanges) {
      await this.professionalService.assertSpecialtiesExist(professional?.specialtyIds);
    }

    const changes: PgUpdateSetSource<typeof users> = {};
    if (name !== undefined) changes.name = name;
    if (email !== undefined) changes.email = email;
    if (active !== undefined) changes.active = active;
    if (roleChanged) changes.role = role;
    // Deactivation or a new role: older login tokens stop working (also after reactivating)
    if (active === false || roleChanged) changes.sessionVersion = NEXT_SESSION_VERSION;

    // The user's fields and the professional profile are saved together, or not at all
    const updated = await this.saveOrConflict(() =>
      this.db.transaction(async (tx) => {
        let saved: User | undefined = user;
        if (Object.keys(changes).length) {
          [saved] = await tx.update(users).set(changes).where(eq(users.id, id)).returning();
        }
        if (saved && newProfile) {
          await this.professionalService.create(tx, id, newProfile);
        } else if (saved && professionalChanges && professional) {
          await this.professionalService.update(tx, id, professional);
        }
        return saved;
      }),
    );
    if (!updated) {
      throw new NotFoundException('Usuário não encontrado');
    }

    if (active === false) {
      await this.accessTokenService.revokeAll(id);
    }
    if (roleChanged) {
      addAuditNote(`Perfil mudou de ${ROLE_LABELS[user.role]} para ${ROLE_LABELS[finalRole]}.`);
    }
    return this.toResponse(updated);
  }

  /** The data POST /users requires for a PROFESSIONAL, to create the profile of a new one. */
  private requiredProfessionalData(
    professional: UpdateUserDto['professional'],
  ): CreateProfessionalDto {
    const { specialtyIds, workDays } = professional ?? {};
    if (!specialtyIds || !workDays) {
      throw new BadRequestException(PROFESSIONAL_DATA_REQUIRED);
    }
    return { specialtyIds, workDays };
  }

  /**
   * The professional's appointments that are still ahead (RN38), by date and time: Scheduled
   * or Confirmed ones that haven't started, and In progress ones that haven't ended. An In
   * progress appointment whose time is over (nobody closed it) doesn't count, so an old one
   * doesn't block the professional forever.
   */
  async findUpcomingAppointments(userId: string): Promise<UpcomingAppointmentDto[]> {
    const now = localDateTime(this.config.getOrThrow<string>('APP_TIME_ZONE'));
    const rows = await this.db
      .select({
        id: appointments.id,
        date: appointments.date,
        startTime: appointments.startTime,
        status: appointments.status,
        customer: { name: customers.name },
        service: { name: services.name },
      })
      .from(appointments)
      .innerJoin(professionals, eq(appointments.professionalId, professionals.id))
      .innerJoin(customers, eq(appointments.customerId, customers.id))
      .innerJoin(services, eq(appointments.serviceId, services.id))
      .where(
        and(
          eq(professionals.userId, userId),
          or(
            and(
              eq(appointments.status, 'IN_PROGRESS'),
              sql`(${appointments.date} + ${appointments.startTime} + make_interval(mins => ${appointments.durationMinutes})) > (${now.date}::date + ${now.time}::time)`,
            ),
            and(
              inArray(appointments.status, ['SCHEDULED', 'CONFIRMED']),
              sql`(${appointments.date} + ${appointments.startTime}) >= (${now.date}::date + ${now.time}::time)`,
            ),
          ),
        ),
      )
      .orderBy(asc(appointments.date), asc(appointments.startTime), asc(appointments.id));
    return rows.map((row) => ({ ...row, startTime: toHHMM(row.startTime) }));
  }

  /**
   * RN38: a professional with upcoming appointments (see findUpcomingAppointments) can't stop
   * taking them, either by being deactivated or by leaving the PROFESSIONAL role (RN31).
   * Answers 409 with how many there are in the message and the list itself in
   * "appointments", so the screen can show what to cancel or transfer first.
   * `blockedAction` ends the message: "... e não pode <blockedAction>." (e.g. "ser inativado").
   */
  private async assertNoUpcomingAppointments(userId: string, blockedAction: string): Promise<void> {
    const upcoming = await this.findUpcomingAppointments(userId);
    if (!upcoming.length) return;

    const total = upcoming.length;
    const message =
      `Este profissional tem ${total} ${total === 1 ? 'agendamento futuro' : 'agendamentos futuros'} ` +
      `(Agendado, Confirmado ou Em andamento) e não pode ${blockedAction}. ` +
      'Cancele ou transfira esses agendamentos antes.';
    const body: UserConflictResponseDto = {
      message,
      error: 'Conflict',
      statusCode: HttpStatus.CONFLICT,
      appointments: upcoming,
    };
    // An object body is sent as is, so it repeats the "error" and "statusCode" of the other 409s
    throw new ConflictException(body);
  }

  /**
   * Permanently deletes the user. Their access tokens are deleted by the FK cascade.
   *
   * Users with history (appointments, services, etc.) can't be deleted: any table that
   * references "users" without ON DELETE CASCADE makes Postgres reject the delete, and we
   * answer 409 asking to deactivate instead. New tables get this rule automatically, as long
   * as their FK to "users" is not "cascade".
   */
  async remove(id: string, currentUserId: string): Promise<void> {
    this.assertNotSelf(id, currentUserId, 'Você não pode excluir a sua própria conta');

    let deleted: { id: string } | undefined;
    try {
      [deleted] = await this.db.delete(users).where(eq(users.id, id)).returning({ id: users.id });
    } catch (error) {
      if (isForeignKeyViolation(error)) {
        throw new ConflictException(
          'Este usuário possui histórico ou agendamentos e não pode ser excluído. ' +
            'Inative o usuário para bloquear o acesso.',
        );
      }
      throw error;
    }
    if (!deleted) {
      throw new NotFoundException('Usuário não encontrado');
    }
  }

  /**
   * Runs a write, translating what another request may have changed in between: the e-mail
   * was taken (409) or a specialty was deleted (400).
   */
  private async saveOrConflict<T>(write: () => Promise<T>): Promise<T> {
    try {
      return await write();
    } catch (error) {
      if (isUniqueViolation(error)) {
        // Only the e-mail is unique among the fields sent; any other duplicate means another
        // request saved the same data first
        throw new ConflictException(
          pgConstraint(error) === EMAIL_UNIQUE
            ? 'E-mail já cadastrado'
            : 'Os dados foram alterados por outra pessoa ao mesmo tempo. Tente de novo',
        );
      }
      if (isForeignKeyViolation(error)) {
        throw new BadRequestException('Uma ou mais especialidades informadas não existem');
      }
      throw error;
    }
  }

  // An admin acting on their own account could lock everyone out. Since only active admins
  // reach these routes, this also guarantees at least one active admin always remains.
  private assertNotSelf(id: string, currentUserId: string, message: string): void {
    if (id === currentUserId) {
      throw new BadRequestException(message);
    }
  }
}

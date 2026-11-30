import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { hash } from 'bcryptjs';
import { and, eq, inArray, or, sql } from 'drizzle-orm';
import type { PgUpdateSetSource } from 'drizzle-orm/pg-core';
import { randomBytes } from 'node:crypto';
import { AccessTokenService } from '../access-token/access-token.service';
import { BCRYPT_ROUNDS } from '../auth/password/password-policy';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { isForeignKeyViolation, isUniqueViolation, pgConstraint } from '../db/pg-errors';
import { localDateTime } from '../common/validators/date-time';
import { appointments, professionals, users } from '../db/schema';
import type { User } from '../db/schema';
import { DefaultShiftService } from '../default-shift/default-shift.service';
import { ProfessionalService } from '../professional/professional.service';
import { CreateUserDto } from './dto/create-user.dto';
import { UpdateUserDto } from './dto/update-user.dto';
import { CreateUserResponseDto, toUserResponse, UserResponseDto } from './dto/user-response.dto';

/** Bumps users.session_version, which invalidates every login token issued before. */
const NEXT_SESSION_VERSION = sql`${users.sessionVersion} + 1`;

/** Unique constraint of users.email (Drizzle's default name for .unique()). */
const EMAIL_UNIQUE = 'users_email_unique';

const ONLY_PROFESSIONALS =
  'Especialidades, dias de atendimento e turno padrão são só para usuários com perfil Profissional';

@Injectable()
export class UserService {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    private readonly accessTokenService: AccessTokenService,
    private readonly config: ConfigService,
    private readonly professionalService: ProfessionalService,
    private readonly defaultShiftService: DefaultShiftService,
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

  async findAll(): Promise<UserResponseDto[]> {
    const rows = await this.db.select().from(users).orderBy(users.name);
    const profiles = await this.professionalService.findByUserIds(
      rows.filter((u) => u.role === 'PROFESSIONAL').map((u) => u.id),
    );
    return rows.map((u) => toUserResponse(u, profiles.get(u.id) ?? null));
  }

  /**
   * Creates the user and, for a PROFESSIONAL, their specialties and work days, all in one
   * transaction: either everything is saved or nothing is.
   */
  async create(dto: CreateUserDto): Promise<CreateUserResponseDto> {
    if (dto.role !== 'PROFESSIONAL' && dto.professional !== undefined) {
      throw new BadRequestException(ONLY_PROFESSIONALS);
    }
    if (await this.findByEmail(dto.email)) {
      throw new ConflictException('E-mail já cadastrado');
    }
    await this.professionalService.assertSpecialtiesExist(dto.professional?.specialtyIds);
    await this.defaultShiftService.assertExists(dto.professional?.defaultShiftId);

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
    // TODO: send the token by e-mail once the mail module exists

    const response: CreateUserResponseDto = { user: await this.toResponse(created) };
    if (this.config.get('NODE_ENV') === 'development') {
      response.firstAccessToken = token;
    }
    return response;
  }

  /** Sets a new password and signs the user out everywhere (older login tokens stop working). */
  async updatePassword(id: string, passwordHash: string): Promise<void> {
    await this.db
      .update(users)
      .set({ passwordHash, sessionVersion: NEXT_SESSION_VERSION })
      .where(eq(users.id, id));
  }

  /**
   * Edits name, e-mail, status (active) and, for a PROFESSIONAL, their specialties and work
   * days (each list sent replaces the current one). The password is never set here (RN03).
   * Deactivating revokes the user's pending first-access and password-reset tokens and blocks
   * sign-in right away, since the JWT guard checks "active" on every request. A professional
   * with upcoming appointments can't be deactivated (RN38).
   */
  async update(id: string, dto: UpdateUserDto, currentUserId: string): Promise<UserResponseDto> {
    const { name, email, active, professional } = dto;
    const professionalChanges =
      professional?.specialtyIds !== undefined ||
      professional?.workDays !== undefined ||
      professional?.defaultShiftId !== undefined;
    if ([name, email, active].every((value) => value === undefined) && !professionalChanges) {
      throw new BadRequestException('Informe ao menos um campo para atualizar');
    }
    if (active === false) {
      this.assertNotSelf(id, currentUserId, 'Você não pode inativar a sua própria conta');
    }

    const user = await this.findById(id);
    if (!user) {
      throw new NotFoundException('Usuário não encontrado');
    }
    if (professionalChanges && user.role !== 'PROFESSIONAL') {
      throw new BadRequestException(ONLY_PROFESSIONALS);
    }
    if (email !== undefined && email !== user.email && (await this.findByEmail(email))) {
      throw new ConflictException('E-mail já cadastrado');
    }
    if (active === false && user.active && user.role === 'PROFESSIONAL') {
      await this.assertNoUpcomingAppointments(id);
    }
    if (professionalChanges) {
      await this.professionalService.assertSpecialtiesExist(professional?.specialtyIds);
      await this.defaultShiftService.assertExists(professional?.defaultShiftId);
    }

    const changes: PgUpdateSetSource<typeof users> = {};
    if (name !== undefined) changes.name = name;
    if (email !== undefined) changes.email = email;
    if (active !== undefined) changes.active = active;
    // Deactivation: older login tokens stop working (also after reactivating)
    if (active === false) changes.sessionVersion = NEXT_SESSION_VERSION;

    // The user's fields and the professional lists are saved together, or not at all
    const updated = await this.saveOrConflict(() =>
      this.db.transaction(async (tx) => {
        let saved: User | undefined = user;
        if (Object.keys(changes).length) {
          [saved] = await tx.update(users).set(changes).where(eq(users.id, id)).returning();
        }
        if (saved && professionalChanges && professional) {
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
    return this.toResponse(updated);
  }

  /**
   * RN38: a professional can't be deactivated while they have upcoming appointments that are
   * Scheduled or Confirmed, or one In progress that hasn't ended yet (409 with how many there
   * are). An In progress appointment whose time is over (nobody closed it) doesn't count.
   */
  private async assertNoUpcomingAppointments(userId: string): Promise<void> {
    const now = localDateTime(this.config.getOrThrow<string>('APP_TIME_ZONE'));
    const total = await this.db.$count(
      appointments,
      and(
        inArray(
          appointments.professionalId,
          this.db
            .select({ id: professionals.id })
            .from(professionals)
            .where(eq(professionals.userId, userId)),
        ),
        or(
          // In progress and not over yet: an old one nobody closed doesn't block forever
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
    );
    if (total > 0) {
      throw new ConflictException(
        `Este profissional tem ${total} ${total === 1 ? 'agendamento futuro' : 'agendamentos futuros'} ` +
          '(Agendado, Confirmado ou Em andamento) e não pode ser inativado. ' +
          'Cancele ou transfira esses agendamentos antes.',
      );
    }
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
   * was taken (409) or a specialty or default shift was deleted (400).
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
        throw new BadRequestException(
          'Uma ou mais especialidades ou o turno padrão informados não existem',
        );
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

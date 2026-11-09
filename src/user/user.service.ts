import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { hash } from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { randomBytes } from 'node:crypto';
import { AccessTokenService } from '../access-token/access-token.service';
import { BCRYPT_ROUNDS } from '../auth/password/password-policy';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { isForeignKeyViolation } from '../db/pg-errors';
import { users } from '../db/schema';
import type { User } from '../db/schema';
import { CreateUserDto } from './dto/create-user.dto';
import { CreateUserResponseDto, toUserResponse, UserResponseDto } from './dto/user-response.dto';

@Injectable()
export class UserService {
  constructor(
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
    private readonly accessTokenService: AccessTokenService,
    private readonly config: ConfigService,
  ) {}

  async findByEmail(email: string): Promise<User | null> {
    const [user] = await this.db.select().from(users).where(eq(users.email, email)).limit(1);
    return user ?? null;
  }

  async findById(id: string): Promise<User | null> {
    const [user] = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    return user ?? null;
  }

  async findAll(): Promise<UserResponseDto[]> {
    return this.db
      .select({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        active: users.active,
      })
      .from(users)
      .orderBy(users.name);
  }

  async create(dto: CreateUserDto): Promise<CreateUserResponseDto> {
    if (await this.findByEmail(dto.email)) {
      throw new ConflictException('E-mail já cadastrado');
    }

    // Random password: the user can only sign in after setting their own on first access
    const passwordHash = await hash(randomBytes(32).toString('hex'), BCRYPT_ROUNDS);

    const [created] = await this.db
      .insert(users)
      .values({ name: dto.name, email: dto.email, role: dto.role, passwordHash })
      .returning();

    const token = await this.accessTokenService.generate(created.id, 'FIRST_ACCESS');
    // TODO: send the token by e-mail once the mail module exists

    const response: CreateUserResponseDto = { user: toUserResponse(created) };
    if (this.config.get('NODE_ENV') === 'development') {
      response.firstAccessToken = token;
    }
    return response;
  }

  async updatePassword(id: string, passwordHash: string): Promise<void> {
    await this.db.update(users).set({ passwordHash }).where(eq(users.id, id));
  }

  /** Blocks sign-in right away (the JWT guard checks "active") and revokes pending tokens. */
  async deactivate(id: string, currentUserId: string): Promise<UserResponseDto> {
    this.assertNotSelf(id, currentUserId, 'Você não pode inativar a sua própria conta');
    const user = await this.setActive(id, false);
    await this.accessTokenService.revokeAll(id);
    return user;
  }

  async activate(id: string): Promise<UserResponseDto> {
    return this.setActive(id, true);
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

  private async setActive(id: string, active: boolean): Promise<UserResponseDto> {
    const [updated] = await this.db
      .update(users)
      .set({ active })
      .where(eq(users.id, id))
      .returning();
    if (!updated) {
      throw new NotFoundException('Usuário não encontrado');
    }
    return toUserResponse(updated);
  }

  // An admin acting on their own account could lock everyone out. Since only active admins
  // reach these routes, this also guarantees at least one active admin always remains.
  private assertNotSelf(id: string, currentUserId: string, message: string): void {
    if (id === currentUserId) {
      throw new BadRequestException(message);
    }
  }
}

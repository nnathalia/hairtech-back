import {
  BadRequestException,
  HttpException,
  HttpStatus,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { randomUUID } from 'node:crypto';
import { AccessTokenService } from '../access-token/access-token.service';
import type { TokenType, User } from '../db/schema';
import { UserResponseDto } from '../user/dto/user-response.dto';
import { UserService } from '../user/user.service';
import {
  ChangePasswordResponseDto,
  ForgotPasswordResponseDto,
  LoginResponseDto,
} from './dto/auth-response.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { CreatePasswordDto } from './dto/create-password.dto';
import { LoginDto } from './dto/login.dto';
import { hashPassword, hashPasswordSync, verifyPassword } from './password/password-hasher';
import {
  LOGIN_BLOCK_MINUTES,
  LoginAttemptService,
  MAX_LOGIN_FAILURES,
} from './login-attempt.service';
import { TokenRevocationService } from './token-revocation.service';
import type { JwtPayload, SessionUser } from './types/jwt-payload';
import { AuditService, type AuditEntry } from '../audit/audit.service';
import { DRIZZLE } from '../db/database.constants';
import type { DrizzleDB } from '../db/database.constants';
import { outsideTransaction, runInTransaction } from '../db/transaction';
import { AccountMailService } from '../mail/account-mail.service';

/** RF04-NF05: at most one password-reset request per e-mail every this many minutes. */
export const RESET_REQUEST_INTERVAL_MINUTES = 5;

/** 429 for a locked e-mail (RN43), saying in how many minutes it can try again. */
export function lockedError(blockedUntil: Date, now = new Date()): HttpException {
  const minutes = Math.max(1, Math.ceil((blockedUntil.getTime() - now.getTime()) / 60_000));
  return new HttpException(
    `Muitas tentativas de login com este e-mail. Tente novamente em ${minutes} ` +
      `${minutes === 1 ? 'minuto' : 'minutos'}.`,
    HttpStatus.TOO_MANY_REQUESTS,
  );
}

@Injectable()
export class AuthService {
  // Compared against when the e-mail doesn't exist, so the response time doesn't reveal it
  private readonly dummyHash = hashPasswordSync('timing-attack-protection');

  constructor(
    private readonly userService: UserService,
    private readonly accessTokenService: AccessTokenService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService,
    private readonly tokenRevocation: TokenRevocationService,
    private readonly audit: AuditService,
    private readonly loginAttempts: LoginAttemptService,
    private readonly accountMail: AccountMailService,
    @Inject(DRIZZLE) private readonly db: DrizzleDB,
  ) {}

  /**
   * Records an access event without waiting for it: the response time stays the same whether
   * or not the e-mail exists, and an audit failure never blocks signing in. It runs outside any
   * open transaction, since nobody waits for it to finish. Only for events that change no
   * data of the user (sign-ins, refused attempts, logout): a new password is audited inside
   * its own transaction (see savePassword).
   */
  private recordAccess(entry: Omit<AuditEntry, 'module'>): void {
    // record() logs its own failures; the catch only guards against an unhandled rejection
    outsideTransaction(() => this.audit.record({ module: 'Autenticação', ...entry })).catch(
      () => undefined,
    );
  }

  /**
   * Saves a new password in one transaction with its audit entry (RF29-NF01): `prepare` runs
   * first in the same transaction (consumes the link's token, or revokes the pending ones) and
   * returns the user; then the password is saved and audited. If any step fails, nothing is
   * saved: no password without its audit entry, and no token spent without a new password.
   * The bcrypt hash is computed by the caller, so the transaction stays short.
   */
  private savePassword(
    passwordHash: string,
    prepare: () => Promise<string>,
    audit: (userId: string) => Omit<AuditEntry, 'module' | 'userId'>,
  ): Promise<string> {
    return runInTransaction(this.db, async () => {
      const userId = await prepare();
      await this.userService.updatePassword(userId, passwordHash);
      await this.audit.record({ module: 'Autenticação', userId, ...audit(userId) });
      return userId;
    });
  }

  /** Ends only the session of this token (this device); other devices stay signed in. */
  async logout(user: SessionUser): Promise<void> {
    await this.tokenRevocation.revoke(user.jti, user.sub, new Date(user.exp * 1000));
    this.recordAccess({
      userId: user.sub,
      action: 'Logout',
      description: 'Sessão encerrada neste dispositivo',
    });
  }

  async login(dto: LoginDto): Promise<LoginResponseDto> {
    // RN43: a locked e-mail is refused before the password is even checked. It works the same
    // for e-mails that aren't registered, so the lock doesn't reveal which ones exist
    const blockedUntil = await this.loginAttempts.blockedUntil(dto.email);
    if (blockedUntil) {
      const user = await this.userService.findByEmail(dto.email);
      this.recordAccess({
        userId: user?.id ?? null,
        userEmail: dto.email,
        action: 'Login bloqueado',
        description: `Tentativa durante o bloqueio por ${MAX_LOGIN_FAILURES} falhas seguidas`,
      });
      throw lockedError(blockedUntil);
    }

    const user = await this.userService.findByEmail(dto.email);

    // Unknown e-mail, wrong password and inactive user all get the same 401 and count toward
    // the lock, so neither the response nor the lock reveals whether the e-mail exists, whether
    // the password is right or whether the account is inactive. Only the audit log tells them apart
    // Native bcrypt, off the main thread; 429 at once when too many are in line (see password-hasher)
    const passwordMatches = await verifyPassword(
      dto.password,
      user?.passwordHash ?? this.dummyHash,
    );
    if (!user || !passwordMatches || !user.active) {
      const lockedNow = await this.loginAttempts.recordFailure(dto.email);
      if (lockedNow) {
        this.recordAccess({
          userId: user?.id ?? null,
          userEmail: dto.email,
          action: 'Login bloqueado',
          description: `E-mail bloqueado por ${LOGIN_BLOCK_MINUTES} minutos após ${MAX_LOGIN_FAILURES} falhas`,
        });
      }
      this.recordAccess(this.failedLoginEntry(dto.email, user, passwordMatches));
      throw new UnauthorizedException('E-mail ou senha inválidos');
    }
    await this.loginAttempts.clear(dto.email);

    // "Manter conectado" issues a longer-lived token. It's still ended at once by logout,
    // a password reset or deactivation, since the JWT guard checks those on every request.
    const expiresIn = this.config.getOrThrow<number>(
      dto.rememberMe ? 'JWT_REMEMBER_EXPIRES_IN' : 'JWT_EXPIRES_IN',
    );
    const accessToken = await this.issueToken(user, expiresIn);

    this.recordAccess({
      userId: user.id,
      action: 'Login',
      description: dto.rememberMe ? 'Login com "manter conectado"' : 'Login',
    });
    return { accessToken, expiresIn, user: await this.userService.toResponse(user) };
  }

  /** Audit entry for a refused login: the log keeps the real reason the response hides. */
  private failedLoginEntry(
    email: string,
    user: User | undefined | null,
    passwordMatches: boolean,
  ): Omit<AuditEntry, 'module'> {
    if (!user) {
      return {
        userId: null,
        userEmail: email,
        action: 'Login falhou',
        description: 'E-mail não cadastrado',
      };
    }
    if (!passwordMatches) {
      return { userId: user.id, action: 'Login falhou', description: 'Senha incorreta' };
    }
    return { userId: user.id, action: 'Login recusado', description: 'Usuário inativo' };
  }

  async me(userId: string): Promise<UserResponseDto> {
    const user = await this.userService.findById(userId);
    if (!user || !user.active) {
      throw new UnauthorizedException('Usuário não encontrado ou inativo');
    }
    return this.userService.toResponse(user);
  }

  /** Sets the password using a FIRST_ACCESS or PASSWORD_RESET token. Password rules are checked in the DTO. */
  async setPassword(dto: CreatePasswordDto, type: TokenType): Promise<void> {
    const passwordHash = await hashPassword(dto.password);
    const userId = await this.savePassword(
      passwordHash,
      () => this.accessTokenService.consume(dto.token, type),
      () =>
        type === 'FIRST_ACCESS'
          ? { action: 'Primeiro acesso', description: 'Senha definida no primeiro acesso' }
          : { action: 'Redefinir senha', description: 'Senha redefinida pelo link de recuperação' },
    );
    // A new password set through the e-mail link also ends a login lock (RN43)
    const user = await this.userService.findById(userId);
    if (user) await this.loginAttempts.clear(user.email);
  }

  /** A login token for the user (with a unique id per device, so logout ends just this one). */
  private issueToken(user: User, expiresIn: number): Promise<string> {
    const payload: JwtPayload = {
      sub: user.id,
      email: user.email,
      role: user.role,
      sessionVersion: user.sessionVersion,
    };
    return this.jwtService.signAsync(payload, { jwtid: randomUUID(), expiresIn });
  }

  /**
   * RN32: the logged-in user changes their own password, confirming the current one. The
   * user's other sessions end and pending first-access and reset tokens stop working, but this
   * session goes on: the response brings a new token, valid until the old one would expire
   * (so "manter conectado" is kept). RN33: the audit trail records that it happened, never the
   * passwords.
   *
   * A wrong current password answers 400, not 401: the front-end treats 401 as an ended
   * session and would sign the user out.
   */
  async changePassword(
    session: SessionUser,
    dto: ChangePasswordDto,
  ): Promise<ChangePasswordResponseDto> {
    const user = await this.userService.findById(session.sub);
    if (!user || !user.active) {
      throw new UnauthorizedException('Usuário não encontrado ou inativo');
    }
    if (!(await verifyPassword(dto.currentPassword, user.passwordHash))) {
      this.recordAccess({
        userId: user.id,
        action: 'Alterar senha falhou',
        description: 'Senha atual incorreta',
      });
      throw new BadRequestException('Senha atual incorreta');
    }
    if (dto.newPassword === dto.currentPassword) {
      throw new BadRequestException('A nova senha deve ser diferente da atual');
    }

    // In one transaction: pending first-access and reset tokens are revoked, the password is
    // saved with a new session_version (every token issued before, this one too, stops
    // working...) and the change is audited. A failure in any step keeps the old password and
    // the pending links
    const passwordHash = await hashPassword(dto.newPassword);
    await this.savePassword(
      passwordHash,
      async () => {
        await this.accessTokenService.revokeAll(user.id);
        return user.id;
      },
      () => ({ action: 'Alterar senha', description: 'Senha alterada pelo próprio usuário' }),
    );

    // ...so this device gets a new one, with the new session_version, expiring when the old
    // token would have
    const updated = (await this.userService.findById(user.id)) ?? user;
    const expiresIn = Math.max(1, session.exp - Math.floor(Date.now() / 1000));
    return { accessToken: await this.issueToken(updated, expiresIn), expiresIn };
  }

  async forgotPassword(email: string): Promise<ForgotPasswordResponseDto> {
    // Always the same response so we don't reveal which e-mails exist
    const response: ForgotPasswordResponseDto = {
      message:
        'Se o e-mail estiver cadastrado, você receberá as instruções para redefinir a senha.',
    };

    const user = await this.userService.findByEmail(email);
    if (!user || !user.active) {
      this.recordAccess({
        userId: user?.id ?? null,
        userEmail: email,
        action: 'Recuperar senha',
        description: user
          ? 'Pedido recusado: usuário inativo'
          : 'Pedido para e-mail não cadastrado',
      });
      return response;
    }

    // RF04-NF05: one request per e-mail every 5 minutes, on top of the per-IP limit, so
    // rotating IPs can't flood one inbox. A request too soon generates nothing, so the link
    // already sent keeps working, and gets the same response, so it reveals nothing either
    const tooSoon = await this.accessTokenService.generatedWithin(
      user.id,
      'PASSWORD_RESET',
      RESET_REQUEST_INTERVAL_MINUTES,
    );
    if (tooSoon) {
      this.recordAccess({
        userId: user.id,
        action: 'Recuperar senha',
        description: `Pedido ignorado: menos de ${RESET_REQUEST_INTERVAL_MINUTES} minutos desde o anterior`,
      });
      return response;
    }

    this.recordAccess({
      userId: user.id,
      action: 'Recuperar senha',
      description: 'Link de recuperação de senha gerado',
    });

    const token = await this.accessTokenService.generate(user.id, 'PASSWORD_RESET');
    // In the background: waiting for the SMTP server would make the response slower for
    // registered e-mails than for unknown ones, revealing which exist. A failure is logged
    // and audited; the user can ask again after the interval
    this.accountMail.sendPasswordResetInBackground(user, token);

    if (this.config.get('NODE_ENV') === 'development') {
      response.token = token;
    }
    return response;
  }
}

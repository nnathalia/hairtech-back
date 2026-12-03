import {
  BadRequestException,
  HttpException,
  HttpStatus,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { compare, hashSync } from 'bcrypt';
import type { AccessTokenService } from '../access-token/access-token.service';
import type { DrizzleDB } from '../db/database.constants';
import type { User } from '../db/schema';
import type { AccountMailService } from '../mail/account-mail.service';
import { toUserResponse } from '../user/dto/user-response.dto';
import type { UserService } from '../user/user.service';
import type { AuditService } from '../audit/audit.service';
import { AuthService, lockedError } from './auth.service';
import {
  MAX_PENDING_PASSWORD_OPERATIONS,
  PASSWORD_BUSY_MESSAGE,
  limited,
} from './password/password-hasher';
import type { LoginAttemptService } from './login-attempt.service';
import type { TokenRevocationService } from './token-revocation.service';
import type { SessionUser } from './types/jwt-payload';

const DAY = 86400;
const MONTH = 30 * DAY;
const PASSWORD = 'Cabelo@2026';
const ANA: User = {
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  name: 'Ana Souza',
  email: 'ana.souza@exemplo.com',
  passwordHash: hashSync(PASSWORD, 4),
  role: 'RECEPTIONIST',
  active: true,
  sessionVersion: 0,
  passwordSetAt: new Date('2026-11-01T12:00:00Z'),
};

describe('AuthService', () => {
  const jwt = new JwtService({ secret: 'segredo-de-teste-com-pelo-menos-32-caracteres' });
  const revoke = jest.fn();
  const record = jest.fn().mockResolvedValue(undefined);
  const updatePassword = jest.fn();
  const revokeAll = jest.fn();
  const consume = jest.fn();
  const generate = jest.fn();
  const generatedWithin = jest.fn();
  const sendPasswordResetInBackground = jest.fn();
  // Login lock per e-mail (RN43)
  const blockedUntil = jest.fn();
  const recordFailure = jest.fn();
  const clear = jest.fn();
  let currentUser: User | null;
  let service: AuthService;
  // The transaction: runs the work and fails as a whole when a step fails (no rollback to fake:
  // the tests check that a failure propagates and nothing after it runs)
  const transaction = jest.fn((work: (tx: unknown) => Promise<unknown>) => work({}));

  // Built once: the constructor hashes a dummy password with the real bcrypt cost, which is
  // slow; building it before every test made the suite time out under load
  beforeAll(() => {
    service = new AuthService(
      {
        findByEmail: () => Promise.resolve(currentUser),
        findById: () => Promise.resolve(currentUser),
        updatePassword,
        toResponse: (user: User) => Promise.resolve(toUserResponse(user)),
      } as unknown as UserService,
      { revokeAll, consume, generate, generatedWithin } as unknown as AccessTokenService,
      jwt,
      new ConfigService({ JWT_EXPIRES_IN: DAY, JWT_REMEMBER_EXPIRES_IN: MONTH }),
      { revoke } as unknown as TokenRevocationService,
      { record } as unknown as AuditService,
      { blockedUntil, recordFailure, clear } as unknown as LoginAttemptService,
      { sendPasswordResetInBackground } as unknown as AccountMailService,
      { transaction } as unknown as DrizzleDB,
    );
  });

  beforeEach(() => {
    currentUser = ANA;
    revoke.mockReset();
    record.mockReset().mockResolvedValue(undefined);
    updatePassword.mockReset();
    revokeAll.mockReset();
    consume.mockReset().mockResolvedValue(ANA.id);
    generate.mockReset().mockResolvedValue('token-de-recuperacao');
    generatedWithin.mockReset().mockResolvedValue(false);
    sendPasswordResetInBackground.mockReset();
    blockedUntil.mockReset().mockResolvedValue(null);
    recordFailure.mockReset().mockResolvedValue(null);
    clear.mockReset();
    transaction.mockClear();
  });

  const audited = () => record.mock.calls.map(([entry]) => entry as Record<string, unknown>);

  const lifetime = (token: string) => {
    const { iat, exp } = jwt.decode<{ iat: number; exp: number }>(token);
    return exp - iat;
  };

  describe('login', () => {
    it('issues a 24-hour token by default', async () => {
      const result = await service.login({ email: ANA.email, password: PASSWORD });
      expect(result.expiresIn).toBe(DAY);
      expect(lifetime(result.accessToken)).toBe(DAY);
    });

    it('issues a 30-day token with "manter conectado"', async () => {
      const result = await service.login({
        email: ANA.email,
        password: PASSWORD,
        rememberMe: true,
      });
      expect(result.expiresIn).toBe(MONTH);
      expect(lifetime(result.accessToken)).toBe(MONTH);
    });

    it('gives every login its own token id (one per device)', async () => {
      const first = await service.login({ email: ANA.email, password: PASSWORD });
      const second = await service.login({ email: ANA.email, password: PASSWORD });
      const jti = (token: string) => jwt.decode<{ jti: string }>(token).jti;
      expect(jti(first.accessToken)).toEqual(expect.any(String));
      expect(jti(first.accessToken)).not.toBe(jti(second.accessToken));
    });

    it('never returns the password hash', async () => {
      const result = await service.login({ email: ANA.email, password: PASSWORD });
      expect(result.user).not.toHaveProperty('passwordHash');
    });

    it('rejects a wrong password and an unknown e-mail with the same message', async () => {
      const error = new UnauthorizedException('E-mail ou senha inválidos');
      await expect(service.login({ email: ANA.email, password: 'Errada@123' })).rejects.toThrow(
        error,
      );
      currentUser = null;
      await expect(service.login({ email: 'x@exemplo.com', password: PASSWORD })).rejects.toThrow(
        error,
      );
    });

    it('rejects inactive users with the same 401 as a wrong password, even with "manter conectado"', async () => {
      currentUser = { ...ANA, active: false };
      await expect(
        service.login({ email: ANA.email, password: PASSWORD, rememberMe: true }),
      ).rejects.toThrow(new UnauthorizedException('E-mail ou senha inválidos'));
    });

    it('answers 429 when too many password checks are in line, without counting a failure', async () => {
      let release!: () => void;
      const gate = new Promise<void>((resolve) => (release = resolve));
      const busy = Array.from({ length: MAX_PENDING_PASSWORD_OPERATIONS }, () =>
        limited(() => gate),
      );

      await expect(service.login({ email: ANA.email, password: PASSWORD })).rejects.toMatchObject({
        message: PASSWORD_BUSY_MESSAGE,
        status: HttpStatus.TOO_MANY_REQUESTS,
      });
      // A busy server is not a wrong password: it must not move the e-mail toward the lock
      expect(recordFailure).not.toHaveBeenCalled();
      expect(clear).not.toHaveBeenCalled();

      release();
      await Promise.all(busy);
    });
  });

  describe('login lock per e-mail (RN43)', () => {
    const inTenMinutes = () => new Date(Date.now() + 10 * 60_000);

    it('refuses a locked e-mail with 429, without checking the password', async () => {
      blockedUntil.mockResolvedValue(inTenMinutes());
      const attempt = service.login({ email: ANA.email, password: PASSWORD });
      await expect(attempt).rejects.toBeInstanceOf(HttpException);
      await expect(attempt).rejects.toMatchObject({
        status: HttpStatus.TOO_MANY_REQUESTS,
        message: 'Muitas tentativas de login com este e-mail. Tente novamente em 10 minutos.',
      });
      expect(recordFailure).not.toHaveBeenCalled();
      expect(audited()).toEqual([expect.objectContaining({ action: 'Login bloqueado' })]);
    });

    it('locks unknown e-mails the same way, so the lock reveals nothing', async () => {
      currentUser = null;
      blockedUntil.mockResolvedValue(inTenMinutes());
      await expect(
        service.login({ email: 'x@exemplo.com', password: PASSWORD }),
      ).rejects.toMatchObject({ status: HttpStatus.TOO_MANY_REQUESTS });
    });

    it('counts a wrong password and an unknown e-mail as failures', async () => {
      await expect(service.login({ email: ANA.email, password: 'Errada@123' })).rejects.toThrow(
        UnauthorizedException,
      );
      currentUser = null;
      await expect(service.login({ email: 'x@exemplo.com', password: PASSWORD })).rejects.toThrow(
        UnauthorizedException,
      );
      expect(recordFailure.mock.calls).toEqual([[ANA.email], ['x@exemplo.com']]);
    });

    it('still answers 401 to the failure that locks the e-mail, and audits the lock', async () => {
      recordFailure.mockResolvedValue(inTenMinutes());
      await expect(service.login({ email: ANA.email, password: 'Errada@123' })).rejects.toThrow(
        UnauthorizedException,
      );
      expect(audited()).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            action: 'Login bloqueado',
            description: 'E-mail bloqueado por 15 minutos após 5 falhas',
          }),
        ]),
      );
    });

    it('forgets the failures after a successful login', async () => {
      await service.login({ email: ANA.email, password: PASSWORD });
      expect(clear).toHaveBeenCalledWith(ANA.email);
      expect(recordFailure).not.toHaveBeenCalled();
    });

    it('counts the right password of an inactive user as a failure, so the lock reveals nothing', async () => {
      currentUser = { ...ANA, active: false };
      await expect(service.login({ email: ANA.email, password: PASSWORD })).rejects.toThrow(
        UnauthorizedException,
      );
      expect(recordFailure).toHaveBeenCalledWith(ANA.email);
      expect(clear).not.toHaveBeenCalled();
    });

    it('ends the lock when the password is reset through the e-mail link', async () => {
      await service.setPassword(
        { token: 'a'.repeat(64), password: 'Tesoura2027', confirmPassword: 'Tesoura2027' },
        'PASSWORD_RESET',
      );
      expect(clear).toHaveBeenCalledWith(ANA.email);
    });

    it('rounds the wait up to whole minutes, at least 1', () => {
      const now = new Date('2026-12-07T14:00:00Z');
      expect(lockedError(new Date('2026-12-07T14:00:20Z'), now).message).toContain('em 1 minuto.');
      expect(lockedError(new Date('2026-12-07T14:14:01Z'), now).message).toContain(
        'em 15 minutos.',
      );
    });
  });

  describe('changePassword (RN32 and RN33)', () => {
    const session = { sub: ANA.id, jti: 'id-do-token', exp: 1_900_000_000 } as SessionUser;

    it('saves the new password, ends the other sessions and revokes pending tokens', async () => {
      await service.changePassword(session, {
        currentPassword: PASSWORD,
        newPassword: 'Tesoura2027',
        confirmNewPassword: 'Tesoura2027',
      });

      // updatePassword bumps session_version: tokens issued before stop working
      expect(updatePassword).toHaveBeenCalledWith(ANA.id, expect.any(String));
      const [, savedHash] = updatePassword.mock.calls[0] as [string, string];
      expect(await compare('Tesoura2027', savedHash)).toBe(true);
      expect(revokeAll).toHaveBeenCalledWith(ANA.id);
      expect(audited()).toEqual([
        {
          module: 'Autenticação',
          userId: ANA.id,
          action: 'Alterar senha',
          description: 'Senha alterada pelo próprio usuário',
        },
      ]);
    });

    it('keeps this session: a new token with the new session version, expiring with the old one', async () => {
      // What findById returns after updatePassword bumped the version
      currentUser = { ...ANA, sessionVersion: 1 };
      const inOneHour = Math.floor(Date.now() / 1000) + 3600;

      const result = await service.changePassword(
        { ...session, exp: inOneHour },
        {
          currentPassword: PASSWORD,
          newPassword: 'Tesoura2027',
          confirmNewPassword: 'Tesoura2027',
        },
      );

      const claims = jwt.decode<{ sub: string; sessionVersion: number; jti: string; exp: number }>(
        result.accessToken,
      );
      expect(claims.sub).toBe(ANA.id);
      expect(claims.sessionVersion).toBe(1);
      // A new session id, not the old token's
      expect(claims.jti).toEqual(expect.any(String));
      expect(claims.jti).not.toBe(session.jti);
      // Same expiry as the old token (give or take the second the test took)
      expect(Math.abs(claims.exp - inOneHour)).toBeLessThanOrEqual(1);
      expect(Math.abs(result.expiresIn - 3600)).toBeLessThanOrEqual(1);
    });

    it('answers 400 (not 401) when the current password is wrong, and audits the attempt', async () => {
      await expect(
        service.changePassword(session, {
          currentPassword: 'Errada123',
          newPassword: 'Tesoura2027',
          confirmNewPassword: 'Tesoura2027',
        }),
      ).rejects.toThrow(new BadRequestException('Senha atual incorreta'));
      expect(updatePassword).not.toHaveBeenCalled();
      expect(audited()).toEqual([expect.objectContaining({ action: 'Alterar senha falhou' })]);
    });

    it('requires a new password different from the current one', async () => {
      await expect(
        service.changePassword(session, {
          currentPassword: PASSWORD,
          newPassword: PASSWORD,
          confirmNewPassword: PASSWORD,
        }),
      ).rejects.toThrow(new BadRequestException('A nova senha deve ser diferente da atual'));
      expect(updatePassword).not.toHaveBeenCalled();
    });

    it('revokes the tokens, saves the password and audits it in one transaction (RF29-NF01)', async () => {
      await service.changePassword(session, {
        currentPassword: PASSWORD,
        newPassword: 'Tesoura2027',
        confirmNewPassword: 'Tesoura2027',
      });
      expect(transaction).toHaveBeenCalledTimes(1);
      // The audit entry is awaited, after the password (it no longer runs in the background)
      expect(record.mock.invocationCallOrder[0]).toBeGreaterThan(
        updatePassword.mock.invocationCallOrder[0],
      );
    });

    it('fails, with no new token, when the audit entry cannot be recorded', async () => {
      record.mockRejectedValueOnce(new Error('banco fora do ar'));
      await expect(
        service.changePassword(session, {
          currentPassword: PASSWORD,
          newPassword: 'Tesoura2027',
          confirmNewPassword: 'Tesoura2027',
        }),
      ).rejects.toThrow('banco fora do ar');
    });

    it('never records the old or the new password (RN33)', async () => {
      await service.changePassword(session, {
        currentPassword: PASSWORD,
        newPassword: 'Tesoura2027',
        confirmNewPassword: 'Tesoura2027',
      });
      const calls = JSON.stringify(record.mock.calls);
      expect(calls).not.toContain(PASSWORD);
      expect(calls).not.toContain('Tesoura2027');
    });
  });

  describe('setPassword: first access and reset by e-mail link (RF03, RF04)', () => {
    const dto = { token: 'a'.repeat(64), password: 'Tesoura2027', confirmPassword: 'Tesoura2027' };

    it.each([
      ['FIRST_ACCESS', 'Primeiro acesso', 'Senha definida no primeiro acesso'],
      ['PASSWORD_RESET', 'Redefinir senha', 'Senha redefinida pelo link de recuperação'],
    ] as const)(
      '%s: consumes the token, saves the password and audits it in one transaction',
      async (type, action, description) => {
        await service.setPassword(dto, type);

        expect(transaction).toHaveBeenCalledTimes(1);
        expect(consume).toHaveBeenCalledWith(dto.token, type);
        const [userId, savedHash] = updatePassword.mock.calls[0] as [string, string];
        expect(userId).toBe(ANA.id);
        expect(await compare('Tesoura2027', savedHash)).toBe(true);
        expect(audited()).toEqual([
          { module: 'Autenticação', userId: ANA.id, action, description },
        ]);
        // A new password also ends a login lock (RN43)
        expect(clear).toHaveBeenCalledWith(ANA.email);
      },
    );

    it('saves nothing when the token is invalid or expired', async () => {
      consume.mockRejectedValue(new BadRequestException('Token inválido ou expirado'));
      await expect(service.setPassword(dto, 'PASSWORD_RESET')).rejects.toThrow(
        new BadRequestException('Token inválido ou expirado'),
      );
      expect(updatePassword).not.toHaveBeenCalled();
      expect(record).not.toHaveBeenCalled();
    });

    it('fails as a whole when the audit entry cannot be recorded (RF29-NF01)', async () => {
      record.mockRejectedValueOnce(new Error('banco fora do ar'));
      await expect(service.setPassword(dto, 'FIRST_ACCESS')).rejects.toThrow('banco fora do ar');
      // The transaction is rolled back: the lock isn't cleared either
      expect(clear).not.toHaveBeenCalled();
    });

    it('never records the password (RN33)', async () => {
      await service.setPassword(dto, 'PASSWORD_RESET');
      expect(JSON.stringify(record.mock.calls)).not.toContain('Tesoura2027');
    });
  });

  describe('forgotPassword interval per e-mail (RF04-NF05)', () => {
    const SAME_RESPONSE = {
      message:
        'Se o e-mail estiver cadastrado, você receberá as instruções para redefinir a senha.',
    };

    it('generates a link when there was no request in the last 5 minutes', async () => {
      await expect(service.forgotPassword(ANA.email)).resolves.toEqual(SAME_RESPONSE);
      expect(generatedWithin).toHaveBeenCalledWith(ANA.id, 'PASSWORD_RESET', 5);
      expect(generate).toHaveBeenCalledWith(ANA.id, 'PASSWORD_RESET');
      // E-mailed in the background, so the response doesn't wait for the SMTP server
      expect(sendPasswordResetInBackground).toHaveBeenCalledWith(ANA, 'token-de-recuperacao');
    });

    it('ignores a request within 5 minutes: no new link, same response, audited', async () => {
      generatedWithin.mockResolvedValue(true);
      await expect(service.forgotPassword(ANA.email)).resolves.toEqual(SAME_RESPONSE);
      // The link already sent is not invalidated by a new one
      expect(generate).not.toHaveBeenCalled();
      expect(audited()).toEqual([
        expect.objectContaining({
          userId: ANA.id,
          action: 'Recuperar senha',
          description: 'Pedido ignorado: menos de 5 minutos desde o anterior',
        }),
      ]);
    });

    it('does not check the interval for unknown or inactive e-mails', async () => {
      currentUser = null;
      await expect(service.forgotPassword('x@exemplo.com')).resolves.toEqual(SAME_RESPONSE);
      currentUser = { ...ANA, active: false };
      await expect(service.forgotPassword(ANA.email)).resolves.toEqual(SAME_RESPONSE);
      expect(generatedWithin).not.toHaveBeenCalled();
      expect(generate).not.toHaveBeenCalled();
      expect(sendPasswordResetInBackground).not.toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    it('revokes only this token, until the moment it would expire', async () => {
      const user = { sub: ANA.id, jti: 'id-do-token', exp: 1_900_000_000 } as SessionUser;
      await service.logout(user);
      expect(revoke).toHaveBeenCalledWith('id-do-token', ANA.id, new Date(1_900_000_000 * 1000));
    });
  });

  describe('audit of access events', () => {
    it('records a login, saying when "manter conectado" was used', async () => {
      await service.login({ email: ANA.email, password: PASSWORD, rememberMe: true });
      expect(audited()).toEqual([
        {
          module: 'Autenticação',
          userId: ANA.id,
          action: 'Login',
          description: 'Login com "manter conectado"',
        },
      ]);
    });

    it('records a wrong password against the user', async () => {
      await expect(service.login({ email: ANA.email, password: 'Errada@123' })).rejects.toThrow();
      expect(audited()).toEqual([
        expect.objectContaining({
          userId: ANA.id,
          action: 'Login falhou',
          description: 'Senha incorreta',
        }),
      ]);
    });

    it('records an unknown e-mail without a user, keeping the e-mail typed', async () => {
      currentUser = null;
      await expect(service.login({ email: 'x@exemplo.com', password: PASSWORD })).rejects.toThrow();
      expect(audited()).toEqual([
        expect.objectContaining({
          userId: null,
          userEmail: 'x@exemplo.com',
          action: 'Login falhou',
          description: 'E-mail não cadastrado',
        }),
      ]);
    });

    it('records a refused login of an inactive user', async () => {
      currentUser = { ...ANA, active: false };
      await expect(service.login({ email: ANA.email, password: PASSWORD })).rejects.toThrow();
      expect(audited()).toEqual([
        expect.objectContaining({ action: 'Login recusado', description: 'Usuário inativo' }),
      ]);
    });

    it('never records the password', async () => {
      await service.login({ email: ANA.email, password: PASSWORD });
      await expect(service.login({ email: ANA.email, password: 'Errada@123' })).rejects.toThrow();
      expect(JSON.stringify(record.mock.calls)).not.toContain(PASSWORD);
      expect(JSON.stringify(record.mock.calls)).not.toContain('Errada@123');
    });

    it('records a logout', async () => {
      await service.logout({ sub: ANA.id, jti: 'id-do-token', exp: 1_900_000_000 } as SessionUser);
      expect(audited()).toEqual([expect.objectContaining({ userId: ANA.id, action: 'Logout' })]);
    });

    it('does not let an audit failure block signing in', async () => {
      record.mockRejectedValueOnce(new Error('banco fora do ar'));
      await expect(service.login({ email: ANA.email, password: PASSWORD })).resolves.toBeDefined();
    });
  });
});

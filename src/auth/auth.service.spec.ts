import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { hashSync } from 'bcryptjs';
import type { AccessTokenService } from '../access-token/access-token.service';
import type { User } from '../db/schema';
import { toUserResponse } from '../user/dto/user-response.dto';
import type { UserService } from '../user/user.service';
import { AuthService } from './auth.service';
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
};

describe('AuthService', () => {
  const jwt = new JwtService({ secret: 'segredo-de-teste-com-pelo-menos-32-caracteres' });
  const revoke = jest.fn();
  let currentUser: User | null;
  let service: AuthService;

  beforeEach(() => {
    currentUser = ANA;
    revoke.mockReset();
    service = new AuthService(
      {
        findByEmail: () => Promise.resolve(currentUser),
        toResponse: (user: User) => Promise.resolve(toUserResponse(user)),
      } as unknown as UserService,
      {} as AccessTokenService,
      jwt,
      new ConfigService({ JWT_EXPIRES_IN: DAY, JWT_REMEMBER_EXPIRES_IN: MONTH }),
      { revoke } as unknown as TokenRevocationService,
    );
  });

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

    it('rejects inactive users, even with "manter conectado"', async () => {
      currentUser = { ...ANA, active: false };
      await expect(
        service.login({ email: ANA.email, password: PASSWORD, rememberMe: true }),
      ).rejects.toThrow(ForbiddenException);
    });
  });

  describe('logout', () => {
    it('revokes only this token, until the moment it would expire', async () => {
      const user = { sub: ANA.id, jti: 'id-do-token', exp: 1_900_000_000 } as SessionUser;
      await service.logout(user);
      expect(revoke).toHaveBeenCalledWith('id-do-token', ANA.id, new Date(1_900_000_000 * 1000));
    });
  });
});

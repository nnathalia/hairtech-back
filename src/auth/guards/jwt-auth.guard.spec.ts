import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { User } from '../../db/schema';
import type { UserService } from '../../user/user.service';
import type { TokenRevocationService } from '../token-revocation.service';
import type { AuthenticatedRequest, JwtPayload } from '../types/jwt-payload';
import { JwtAuthGuard } from './jwt-auth.guard';

const SECRET = 'segredo-de-teste-com-pelo-menos-32-caracteres';
const JTI = '9d2f6c1e-4b8a-4e3f-a7c5-0b1d2e3f4a5b';
const ANA: User = {
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  name: 'Ana Souza',
  email: 'ana.souza@exemplo.com',
  passwordHash: 'hash',
  role: 'RECEPTIONIST',
  active: true,
  sessionVersion: 2,
  passwordSetAt: new Date('2026-11-01T12:00:00Z'),
};
const SESSION_ENDED = new UnauthorizedException('Sessão encerrada. Faça login novamente');

describe('JwtAuthGuard', () => {
  const jwt = new JwtService({ secret: SECRET, signOptions: { expiresIn: 3600 } });
  let currentUser: User | null;
  let revokedJtis: string[];
  const guard = new JwtAuthGuard(
    { getAllAndOverride: () => false } as unknown as Reflector,
    jwt,
    { findById: () => Promise.resolve(currentUser) } as unknown as UserService,
    {
      isRevoked: (jti: string) => Promise.resolve(revokedJtis.includes(jti)),
    } as unknown as TokenRevocationService,
  );

  // jwtid null signs a token without "jti"
  const run = async (payload: JwtPayload, jwtid: string | null = JTI) => {
    const token = await jwt.signAsync(payload, jwtid ? { jwtid } : {});
    const request = { headers: { authorization: `Bearer ${token}` } } as AuthenticatedRequest;
    const context = {
      getHandler: () => undefined,
      getClass: () => undefined,
      switchToHttp: () => ({ getRequest: () => request }),
    } as unknown as ExecutionContext;
    return { result: guard.canActivate(context), request };
  };
  const payload = (sessionVersion: number): JwtPayload => ({
    sub: ANA.id,
    email: ANA.email,
    role: ANA.role,
    sessionVersion,
  });

  beforeEach(() => {
    currentUser = ANA;
    revokedJtis = [];
  });

  it('accepts a valid token and exposes its id and expiration', async () => {
    const { result, request } = await run(payload(2));
    await expect(result).resolves.toBe(true);
    expect(request.user).toMatchObject({ ...payload(2), jti: JTI });
    expect(request.user?.exp).toEqual(expect.any(Number));
  });

  it('rejects a token that was logged out on this device', async () => {
    revokedJtis = [JTI];
    const { result } = await run(payload(2));
    await expect(result).rejects.toThrow(SESSION_ENDED);
  });

  it('keeps accepting tokens from other devices after a logout', async () => {
    revokedJtis = ['outro-dispositivo'];
    const { result } = await run(payload(2));
    await expect(result).resolves.toBe(true);
  });

  it('rejects a token without an id (issued before logout existed)', async () => {
    const { result } = await run(payload(2), null);
    await expect(result).rejects.toThrow(SESSION_ENDED);
  });

  it('rejects a token issued before the password changed', async () => {
    const { result } = await run(payload(1));
    await expect(result).rejects.toThrow(SESSION_ENDED);
  });

  it('rejects tokens issued before session versions existed', async () => {
    const { sessionVersion: _unused, ...legacy } = payload(0);
    const { result } = await run(legacy as JwtPayload);
    await expect(result).rejects.toThrow(UnauthorizedException);
  });

  it('rejects inactive users', async () => {
    currentUser = { ...ANA, active: false };
    const { result } = await run(payload(2));
    await expect(result).rejects.toThrow(
      new UnauthorizedException('Usuário não encontrado ou inativo'),
    );
  });
});

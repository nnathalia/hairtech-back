import { ExecutionContext, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import type { User } from '../../db/schema';
import type { UserService } from '../../user/user.service';
import type { AuthenticatedRequest, JwtPayload } from '../types/jwt-payload';
import { JwtAuthGuard } from './jwt-auth.guard';

const SECRET = 'segredo-de-teste-com-pelo-menos-32-caracteres';
const ANA: User = {
  id: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  name: 'Ana Souza',
  email: 'ana.souza@exemplo.com',
  passwordHash: 'hash',
  role: 'RECEPTIONIST',
  active: true,
  sessionVersion: 2,
};

describe('JwtAuthGuard', () => {
  const jwt = new JwtService({ secret: SECRET });
  let currentUser: User | null;
  const guard = new JwtAuthGuard({ getAllAndOverride: () => false } as unknown as Reflector, jwt, {
    findById: () => Promise.resolve(currentUser),
  } as unknown as UserService);

  const run = async (payload: JwtPayload) => {
    const request = {
      headers: { authorization: `Bearer ${await jwt.signAsync(payload)}` },
    } as AuthenticatedRequest;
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
  });

  it('accepts a token from the current session version', async () => {
    const { result, request } = await run(payload(2));
    await expect(result).resolves.toBe(true);
    expect(request.user).toEqual(payload(2));
  });

  it('rejects a token issued before the password changed', async () => {
    const { result } = await run(payload(1));
    await expect(result).rejects.toThrow(
      new UnauthorizedException('Sessão encerrada. Faça login novamente'),
    );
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

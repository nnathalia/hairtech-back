import { ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { Request, Response } from 'express';
import type { AuthService } from '../auth/auth.service';
import type { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import type { SessionUser } from '../auth/types/jwt-payload';
import { ApiDocsController, DOCS_ADMIN_ONLY } from './api-docs.controller';

const session = (role: SessionUser['role']): SessionUser => ({
  sub: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  email: 'ana.souza@exemplo.com',
  role,
  sessionVersion: 1,
  jti: '9d2f6c1e-4b8a-4e3f-a7c5-0b1d2e3f4a5b',
  exp: 2_000_000_000,
});

describe('ApiDocsController', () => {
  let role: SessionUser['role'];
  let env: Record<string, string>;
  const authService = {
    login: jest.fn(() => Promise.resolve({ accessToken: 'token', expiresIn: 86400 })),
    logout: jest.fn(() => Promise.resolve()),
  };
  const guard = {
    authenticate: jest.fn((token: string) =>
      token === 'token'
        ? Promise.resolve(session(role))
        : Promise.reject(new UnauthorizedException('Token inválido ou expirado')),
    ),
  };
  const controller = new ApiDocsController(
    authService as unknown as AuthService,
    guard as unknown as JwtAuthGuard,
    { get: (key: string) => env[key] } as unknown as ConfigService,
  );
  const response = () => {
    const res = {
      cookie: jest.fn(),
      clearCookie: jest.fn(),
      set: jest.fn(),
      type: jest.fn(),
      send: jest.fn(),
      redirect: jest.fn(),
    };
    res.type.mockReturnValue(res);
    return res;
  };
  const credentials = { email: 'ana.souza@exemplo.com', password: 'Cabelo@2026' };

  beforeEach(() => {
    jest.clearAllMocks();
    role = 'ADMIN';
    env = { NODE_ENV: 'production', DOCS_ENABLED: 'true' };
  });

  describe('login', () => {
    it('logs an administrator in through AuthService and keeps the token in a cookie', async () => {
      const res = response();
      await controller.login({ ...credentials, rememberMe: true }, res as unknown as Response);
      // "Manter conectado" doesn't apply to the docs
      expect(authService.login).toHaveBeenCalledWith({ ...credentials, rememberMe: false });
      expect(res.cookie).toHaveBeenCalledWith('hairtech_docs', 'token', {
        httpOnly: true,
        sameSite: 'strict',
        secure: true,
        path: '/docs',
        maxAge: 86_400_000,
      });
    });

    it('drops the Secure flag in development, where the API runs on plain http', async () => {
      env = { NODE_ENV: 'development' };
      const res = response();
      await controller.login(credentials, res as unknown as Response);
      expect(res.cookie).toHaveBeenCalledWith(
        'hairtech_docs',
        'token',
        expect.objectContaining({ secure: false }),
      );
    });

    it('refuses other roles with 403 and ends the session it just opened', async () => {
      role = 'RECEPTIONIST';
      const res = response();
      await expect(controller.login(credentials, res as unknown as Response)).rejects.toThrow(
        new ForbiddenException(DOCS_ADMIN_ONLY),
      );
      expect(authService.logout).toHaveBeenCalledWith(session('RECEPTIONIST'));
      expect(res.cookie).not.toHaveBeenCalled();
    });

    it('passes on the errors of AuthService.login (wrong password, lock, limit)', async () => {
      authService.login.mockRejectedValueOnce(
        new UnauthorizedException('E-mail ou senha inválidos'),
      );
      const res = response();
      await expect(controller.login(credentials, res as unknown as Response)).rejects.toThrow(
        'E-mail ou senha inválidos',
      );
      expect(res.cookie).not.toHaveBeenCalled();
    });

    it('does not exist while the docs are off', async () => {
      env = { NODE_ENV: 'production' };
      await expect(
        controller.login(credentials, response() as unknown as Response),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(authService.login).not.toHaveBeenCalled();
    });
  });

  describe('page', () => {
    it('shows the login page without a session', async () => {
      const res = response();
      await controller.page({ headers: {} } as Request, res as unknown as Response);
      expect(res.type).toHaveBeenCalledWith('html');
      expect(res.send).toHaveBeenCalledWith(expect.stringContaining('Documentação da API'));
    });

    it('goes straight to the docs when the administrator is already logged in', async () => {
      const res = response();
      const req = { headers: { cookie: 'hairtech_docs=token' } } as unknown as Request;
      await controller.page(req, res as unknown as Response);
      expect(res.redirect).toHaveBeenCalledWith(302, '/docs');
      expect(res.send).not.toHaveBeenCalled();
    });
  });

  describe('logout', () => {
    it('ends the session, clears the cookie and goes back to the login', async () => {
      const res = response();
      const req = { headers: { cookie: 'hairtech_docs=token' } } as unknown as Request;
      await controller.logout(req, res as unknown as Response);
      expect(authService.logout).toHaveBeenCalledWith(session('ADMIN'));
      expect(res.clearCookie).toHaveBeenCalledWith('hairtech_docs', { path: '/docs' });
      expect(res.redirect).toHaveBeenCalledWith(303, '/docs/login');
    });

    it('only clears the cookie when the session had already ended', async () => {
      const res = response();
      const req = { headers: { cookie: 'hairtech_docs=velho' } } as unknown as Request;
      await controller.logout(req, res as unknown as Response);
      expect(authService.logout).not.toHaveBeenCalled();
      expect(res.clearCookie).toHaveBeenCalled();
    });
  });
});

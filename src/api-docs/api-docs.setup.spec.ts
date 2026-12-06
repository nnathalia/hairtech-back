import { UnauthorizedException } from '@nestjs/common';
import type { ConfigService } from '@nestjs/config';
import type { NextFunction, Request, Response } from 'express';
import type { SessionUser } from '../auth/types/jwt-payload';
import { isPublicDocsPath, readCookie } from './api-docs.constants';
import { adminSession, docsEnabled, docsSessionMiddleware, docsToken } from './api-docs.setup';

const configWith = (values: Record<string, string>) =>
  ({ get: (key: string) => values[key] }) as unknown as ConfigService;

const session = (role: SessionUser['role']): SessionUser => ({
  sub: '7c9e6679-7425-40de-944b-e07fc1f90ae7',
  email: 'ana.souza@exemplo.com',
  role,
  sessionVersion: 1,
  jti: '9d2f6c1e-4b8a-4e3f-a7c5-0b1d2e3f4a5b',
  exp: 2_000_000_000,
});

/** Guard falso: "admin" e "recepcao" são tokens válidos; qualquer outro é recusado. */
const guard = {
  authenticate: (token: string) => {
    if (token === 'admin') return Promise.resolve(session('ADMIN'));
    if (token === 'recepcao') return Promise.resolve(session('RECEPTIONIST'));
    return Promise.reject(new UnauthorizedException('Token inválido ou expirado'));
  },
};

const request = (path: string, headers: Record<string, string> = {}) =>
  ({ path, headers }) as unknown as Request;

async function run(path: string, headers: Record<string, string> = {}) {
  const res = {
    set: jest.fn().mockReturnThis(),
    status: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
    redirect: jest.fn(),
  };
  const next: NextFunction = jest.fn();
  await docsSessionMiddleware(guard)(request(path, headers), res as unknown as Response, next);
  return { res, next };
}

describe('docsEnabled', () => {
  it('is always on in development', () => {
    expect(docsEnabled(configWith({ NODE_ENV: 'development' }))).toBe(true);
  });

  it('is on outside development only with DOCS_ENABLED=true', () => {
    expect(docsEnabled(configWith({ NODE_ENV: 'production' }))).toBe(false);
    expect(docsEnabled(configWith({ NODE_ENV: 'production', DOCS_ENABLED: 'false' }))).toBe(false);
    expect(docsEnabled(configWith({ NODE_ENV: 'production', DOCS_ENABLED: 'true' }))).toBe(true);
  });
});

describe('docs token', () => {
  it('reads the docs cookie among others, decoding it', () => {
    expect(readCookie('a=1; hairtech_docs=abc%2Edef; b=2', 'hairtech_docs')).toBe('abc.def');
    expect(readCookie('outro=1', 'hairtech_docs')).toBeUndefined();
    expect(readCookie(undefined, 'hairtech_docs')).toBeUndefined();
  });

  it('prefers the cookie and falls back to a Bearer token', () => {
    expect(docsToken(request('/', { cookie: 'hairtech_docs=admin' }))).toBe('admin');
    expect(docsToken(request('/json', { authorization: 'Bearer admin' }))).toBe('admin');
    expect(
      docsToken(request('/json', { authorization: 'Basic ZG9jczpzZW5oYQ==' })),
    ).toBeUndefined();
  });

  it('only accepts a valid session of an administrator', async () => {
    expect(await adminSession(guard, 'admin')).toMatchObject({ role: 'ADMIN' });
    expect(await adminSession(guard, 'recepcao')).toBeNull();
    expect(await adminSession(guard, 'expirado')).toBeNull();
    expect(await adminSession(guard, undefined)).toBeNull();
  });
});

describe('docsSessionMiddleware', () => {
  it.each(['/login', '/logout', '/assets/logo-green.svg'])('leaves %s open', async (path) => {
    expect(isPublicDocsPath(path)).toBe(true);
    const { next } = await run(path);
    expect(next).toHaveBeenCalled();
  });

  it('lets an administrator in with the cookie or a Bearer token', async () => {
    expect((await run('/', { cookie: 'hairtech_docs=admin' })).next).toHaveBeenCalled();
    expect((await run('/json', { authorization: 'Bearer admin' })).next).toHaveBeenCalled();
  });

  it.each([
    ['without login', {}],
    ['with an expired or ended session', { cookie: 'hairtech_docs=expirado' }],
    ['with another role', { cookie: 'hairtech_docs=recepcao' }],
  ])('sends the page to the login %s', async (_case, headers) => {
    const { res, next } = await run('/', headers);
    expect(next).not.toHaveBeenCalled();
    expect(res.redirect).toHaveBeenCalledWith(302, '/docs/login');
  });

  it('answers 401 on the JSON instead of redirecting', async () => {
    const { res, next } = await run('/json', { authorization: 'Bearer recepcao' });
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.redirect).not.toHaveBeenCalled();
  });
});

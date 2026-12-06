import type { ConfigService } from '@nestjs/config';
import type { NextFunction, Request, Response } from 'express';
import { docsAccess, docsBasicAuth } from './docs';

const configWith = (values: Record<string, string>) =>
  ({ get: (key: string) => values[key] }) as unknown as ConfigService;

const credentials = { user: 'docs', password: 'uma-senha-bem-longa-para-docs' };

function call(authorization?: string) {
  const req = { headers: authorization ? { authorization } : {} } as Request;
  const res = {
    status: jest.fn().mockReturnThis(),
    set: jest.fn().mockReturnThis(),
    json: jest.fn().mockReturnThis(),
  };
  const next: NextFunction = jest.fn();
  docsBasicAuth(credentials)(req, res as unknown as Response, next);
  return { res, next };
}

const basic = (user: string, password: string) =>
  `Basic ${Buffer.from(`${user}:${password}`).toString('base64')}`;

describe('docsAccess', () => {
  it('opens the docs without login in development', () => {
    expect(docsAccess(configWith({ NODE_ENV: 'development' }))).toEqual({
      enabled: true,
      credentials: null,
    });
  });

  it('keeps the docs off in production without DOCS_USER and DOCS_PASSWORD', () => {
    expect(docsAccess(configWith({ NODE_ENV: 'production' }))).toEqual({ enabled: false });
  });

  it('turns the docs on behind login in production with both variables', () => {
    const config = configWith({
      NODE_ENV: 'production',
      DOCS_USER: credentials.user,
      DOCS_PASSWORD: credentials.password,
    });
    expect(docsAccess(config)).toEqual({ enabled: true, credentials });
  });
});

describe('docsBasicAuth', () => {
  it('lets the right user and password through', () => {
    const { res, next } = call(basic(credentials.user, credentials.password));
    expect(next).toHaveBeenCalled();
    expect(res.status).not.toHaveBeenCalled();
  });

  it.each([
    ['without credentials', undefined],
    ['with a wrong password', basic(credentials.user, 'senha-errada')],
    ['with a wrong user', basic('outro', credentials.password)],
    ['with a Bearer token', 'Bearer abc.def.ghi'],
    [
      'with malformed Basic credentials',
      `Basic ${Buffer.from('sem-separador').toString('base64')}`,
    ],
  ])('asks for login %s', (_case, authorization) => {
    const { res, next } = call(authorization);
    expect(next).not.toHaveBeenCalled();
    expect(res.status).toHaveBeenCalledWith(401);
    expect(res.set).toHaveBeenCalledWith(
      'WWW-Authenticate',
      expect.stringContaining('Basic realm="HairTech API - Docs"'),
    );
  });

  it('accepts a password that contains ":"', () => {
    const withColon = { user: 'docs', password: 'senha:com:dois-pontos-123' };
    const req = {
      headers: { authorization: basic(withColon.user, withColon.password) },
    } as Request;
    const next = jest.fn();
    docsBasicAuth(withColon)(req, {} as Response, next);
    expect(next).toHaveBeenCalled();
  });
});

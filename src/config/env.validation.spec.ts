import { validateEnv } from './env.validation';

const BASE = {
  DATABASE_URL: 'postgresql://usuario:senha@localhost:5432/meu_banco',
  JWT_SECRET: 'segredo-de-teste-com-pelo-menos-32-caracteres',
  NODE_ENV: 'development',
  MAIL_HOST: 'localhost',
  MAIL_FROM: 'HairTech <nao-responda@hairtech.local>',
  FRONTEND_URL: 'http://localhost:5173',
};

describe('validateEnv', () => {
  it('uses 24 hours and 30 days as default token lifetimes', () => {
    expect(validateEnv(BASE)).toMatchObject({
      JWT_EXPIRES_IN: 86400,
      JWT_REMEMBER_EXPIRES_IN: 2592000,
    });
  });

  it('reads custom lifetimes as numbers', () => {
    expect(
      validateEnv({ ...BASE, JWT_EXPIRES_IN: '3600', JWT_REMEMBER_EXPIRES_IN: '604800' }),
    ).toMatchObject({ JWT_EXPIRES_IN: 3600, JWT_REMEMBER_EXPIRES_IN: 604800 });
  });

  it('rejects an invalid "manter conectado" lifetime', () => {
    expect(() => validateEnv({ ...BASE, JWT_REMEMBER_EXPIRES_IN: 'trinta dias' })).toThrow(
      'JWT_REMEMBER_EXPIRES_IN deve ser um número inteiro de segundos',
    );
  });

  it('rejects a "manter conectado" lifetime shorter than the normal one', () => {
    expect(() =>
      validateEnv({ ...BASE, JWT_EXPIRES_IN: '86400', JWT_REMEMBER_EXPIRES_IN: '3600' }),
    ).toThrow('JWT_REMEMBER_EXPIRES_IN deve ser maior ou igual a JWT_EXPIRES_IN');
  });

  it('treats a missing NODE_ENV as production', () => {
    const { NODE_ENV: _unused, ...withoutNodeEnv } = BASE;
    expect(validateEnv(withoutNodeEnv).NODE_ENV).toBe('production');
  });

  it('rejects a short JWT secret', () => {
    expect(() => validateEnv({ ...BASE, JWT_SECRET: 'curto' })).toThrow(
      'JWT_SECRET é obrigatório e deve ter pelo menos 32 caracteres',
    );
  });

  it('uses São Paulo as the default salon time zone', () => {
    expect(validateEnv(BASE).APP_TIME_ZONE).toBe('America/Sao_Paulo');
  });

  it('requires the mail settings outside tests', () => {
    const { MAIL_HOST: _h, MAIL_FROM: _f, FRONTEND_URL: _u, ...withoutMail } = BASE;
    expect(() => validateEnv(withoutMail)).toThrow(
      /MAIL_HOST é obrigatório[\s\S]*MAIL_FROM é obrigatório[\s\S]*FRONTEND_URL é obrigatório/,
    );
    expect(() => validateEnv({ ...withoutMail, NODE_ENV: 'test' })).not.toThrow();
  });

  it('uses port 587 by default and drops the trailing slash of FRONTEND_URL', () => {
    expect(validateEnv({ ...BASE, FRONTEND_URL: 'https://app.hairtech.com.br/' })).toMatchObject({
      MAIL_PORT: 587,
      FRONTEND_URL: 'https://app.hairtech.com.br',
    });
  });

  it('rejects an invalid port, a lone SMTP user and a non-http front-end address', () => {
    expect(() => validateEnv({ ...BASE, MAIL_PORT: '99999' })).toThrow(
      'MAIL_PORT deve ser uma porta entre 1 e 65535',
    );
    expect(() => validateEnv({ ...BASE, MAIL_USER: 'apikey' })).toThrow(
      'MAIL_USER e MAIL_PASSWORD devem ser preenchidos juntos',
    );
    expect(() => validateEnv({ ...BASE, FRONTEND_URL: 'app.hairtech.com.br' })).toThrow(
      'FRONTEND_URL deve ser um endereço http(s)',
    );
  });

  it('requires DOCS_USER and DOCS_PASSWORD together', () => {
    expect(() => validateEnv({ ...BASE, DOCS_USER: 'docs' })).toThrow(
      'DOCS_USER e DOCS_PASSWORD devem ser preenchidos juntos',
    );
    expect(() => validateEnv(BASE)).not.toThrow();
  });

  it('requires a long DOCS_PASSWORD outside development', () => {
    const docs = { DOCS_USER: 'docs', DOCS_PASSWORD: 'curta' };
    expect(() => validateEnv({ ...BASE, ...docs, NODE_ENV: 'production' })).toThrow(
      'DOCS_PASSWORD deve ter pelo menos 16 caracteres',
    );
    expect(() => validateEnv({ ...BASE, ...docs })).not.toThrow();
    expect(() =>
      validateEnv({
        ...BASE,
        NODE_ENV: 'production',
        DOCS_USER: 'docs',
        DOCS_PASSWORD: 'uma-senha-bem-longa-para-docs',
      }),
    ).not.toThrow();
  });

  it('rejects an invalid time zone', () => {
    expect(() => validateEnv({ ...BASE, APP_TIME_ZONE: 'Brasil/Hora_Certa' })).toThrow(
      'APP_TIME_ZONE deve ser um fuso horário válido',
    );
  });
});

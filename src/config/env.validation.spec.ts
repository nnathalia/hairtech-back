import { validateEnv } from './env.validation';

const BASE = {
  DATABASE_URL: 'postgresql://usuario:senha@localhost:5432/meu_banco',
  JWT_SECRET: 'segredo-de-teste-com-pelo-menos-32-caracteres',
  NODE_ENV: 'development',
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

  it('rejects an invalid time zone', () => {
    expect(() => validateEnv({ ...BASE, APP_TIME_ZONE: 'Brasil/Hora_Certa' })).toThrow(
      'APP_TIME_ZONE deve ser um fuso horário válido',
    );
  });
});

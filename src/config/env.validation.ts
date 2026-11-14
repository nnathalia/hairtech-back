import { isValidTimeZone } from '../common/validators/date-time';

const NODE_ENVS = ['development', 'test', 'production'] as const;

/** Validates the environment on startup so the app never boots with a missing or weak config. */
export function validateEnv(env: Record<string, unknown>): Record<string, unknown> {
  const errors: string[] = [];

  const nodeEnv = env.NODE_ENV ?? 'production';
  if (!NODE_ENVS.includes(nodeEnv as (typeof NODE_ENVS)[number])) {
    errors.push(`NODE_ENV deve ser um destes: ${NODE_ENVS.join(', ')}`);
  }

  if (!env.DATABASE_URL) {
    errors.push('DATABASE_URL é obrigatório');
  }

  const jwtSecret = env.JWT_SECRET;
  if (typeof jwtSecret !== 'string' || jwtSecret.length < 32) {
    errors.push('JWT_SECRET é obrigatório e deve ter pelo menos 32 caracteres');
  }

  const expiresIn = Number(env.JWT_EXPIRES_IN ?? 86400);
  if (!Number.isInteger(expiresIn) || expiresIn <= 0) {
    errors.push('JWT_EXPIRES_IN deve ser um número inteiro de segundos');
  }

  // "Manter conectado": longer-lived login token (default 30 days)
  const rememberExpiresIn = Number(env.JWT_REMEMBER_EXPIRES_IN ?? 2592000);
  if (!Number.isInteger(rememberExpiresIn) || rememberExpiresIn <= 0) {
    errors.push('JWT_REMEMBER_EXPIRES_IN deve ser um número inteiro de segundos');
  } else if (rememberExpiresIn < expiresIn) {
    errors.push('JWT_REMEMBER_EXPIRES_IN deve ser maior ou igual a JWT_EXPIRES_IN');
  }

  // Salon's time zone: decides what "today" and "already past" mean for appointments
  const timeZone = env.APP_TIME_ZONE ?? 'America/Sao_Paulo';
  if (typeof timeZone !== 'string' || !isValidTimeZone(timeZone)) {
    errors.push('APP_TIME_ZONE deve ser um fuso horário válido, ex.: America/Sao_Paulo');
  }

  if (errors.length) {
    throw new Error(`Configuração inválida no .env:\n- ${errors.join('\n- ')}`);
  }

  // Missing NODE_ENV is treated as production: the safest default
  return {
    ...env,
    NODE_ENV: nodeEnv,
    JWT_EXPIRES_IN: expiresIn,
    JWT_REMEMBER_EXPIRES_IN: rememberExpiresIn,
    APP_TIME_ZONE: timeZone,
  };
}

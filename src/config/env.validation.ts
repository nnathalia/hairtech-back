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

  // E-mail (RN03, RN04): tests use an in-memory mailbox, so only they may leave it empty
  const mail = validateMail(env, nodeEnv === 'test', errors);

  validateDocs(env, nodeEnv === 'development', errors);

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
    ...mail,
  };
}

/** SMTP server, sender and the front-end address the e-mail links point to. */
function validateMail(
  env: Record<string, unknown>,
  optional: boolean,
  errors: string[],
): Record<string, unknown> {
  const filled = (name: string) => typeof env[name] === 'string' && env[name] !== '';

  if (!optional) {
    for (const name of ['MAIL_HOST', 'MAIL_FROM', 'FRONTEND_URL']) {
      if (!filled(name)) errors.push(`${name} é obrigatório`);
    }
  }

  const port = Number(env.MAIL_PORT ?? 587);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    errors.push('MAIL_PORT deve ser uma porta entre 1 e 65535');
  }

  if (filled('MAIL_USER') !== filled('MAIL_PASSWORD')) {
    errors.push('MAIL_USER e MAIL_PASSWORD devem ser preenchidos juntos (ou ambos vazios)');
  }

  const frontendUrl = env.FRONTEND_URL;
  if (filled('FRONTEND_URL') && !isHttpUrl(frontendUrl as string)) {
    errors.push('FRONTEND_URL deve ser um endereço http(s), ex.: https://app.hairtech.com.br');
  }

  return {
    MAIL_PORT: port,
    // Without the trailing slash, so links are built as `${FRONTEND_URL}/definir-senha`
    ...(typeof frontendUrl === 'string' && { FRONTEND_URL: frontendUrl.replace(/\/+$/, '') }),
  };
}

/** Minimum length of DOCS_PASSWORD outside development: the Basic login has no attempt limit. */
export const DOCS_PASSWORD_MIN_LENGTH = 16;

/**
 * Login of the API docs (/docs) outside development. Both empty keeps the docs off;
 * filled, they turn the docs on behind that login.
 */
function validateDocs(env: Record<string, unknown>, development: boolean, errors: string[]): void {
  const filled = (name: string) => typeof env[name] === 'string' && env[name] !== '';
  if (filled('DOCS_USER') !== filled('DOCS_PASSWORD')) {
    errors.push('DOCS_USER e DOCS_PASSWORD devem ser preenchidos juntos (ou ambos vazios)');
    return;
  }
  const password = env.DOCS_PASSWORD;
  if (
    !development &&
    typeof password === 'string' &&
    password !== '' &&
    password.length < DOCS_PASSWORD_MIN_LENGTH
  ) {
    errors.push(`DOCS_PASSWORD deve ter pelo menos ${DOCS_PASSWORD_MIN_LENGTH} caracteres`);
  }
}

function isHttpUrl(value: string): boolean {
  try {
    return ['http:', 'https:'].includes(new URL(value).protocol);
  } catch {
    return false;
  }
}

// Ambiente isolado dos testes de carga: lê o .env e troca só o que o teste precisa.
// - Banco separado (hairtech_loadtest), para não sujar o banco de desenvolvimento
// - Observe sem chaves, para o tráfego sintético não aparecer nos dados de produção
// - TRUST_PROXY=1, para cada usuário virtual do k6 ter o próprio IP (X-Forwarded-For)
// - Porta própria (3100), para não brigar com a API de desenvolvimento
import 'dotenv/config';

export const LOAD_PORT = process.env.LOAD_PORT ?? '3100';
export const LOAD_DB = process.env.LOAD_DB ?? 'hairtech_loadtest';

// Credenciais só do banco de carga (descartável). Não são as do .env
export const LOAD_ADMIN_EMAIL = 'admin.carga@exemplo.com';
export const LOAD_PASSWORD = process.env.LOAD_PASSWORD ?? 'CargaTeste2026';

export function loadEnv(nodeEnv) {
  if (!process.env.DATABASE_URL) throw new Error('Defina DATABASE_URL no .env');
  const url = new URL(process.env.DATABASE_URL);
  url.pathname = `/${LOAD_DB}`;

  return {
    ...process.env,
    NODE_ENV: nodeEnv,
    PORT: LOAD_PORT,
    DATABASE_URL: url.toString(),
    OBSERVE_APP_KEY: '',
    OBSERVE_APP_SECRET: '',
    TRUST_PROXY: '1',
    CORS_ORIGIN: '',
    ADMIN_NAME: 'Administrador Carga',
    ADMIN_EMAIL: LOAD_ADMIN_EMAIL,
    ADMIN_PASSWORD: LOAD_PASSWORD,
  };
}

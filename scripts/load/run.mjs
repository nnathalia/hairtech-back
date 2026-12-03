// Uso:
//   node scripts/load/run.mjs db                 aplica as migrações e cria o admin no banco de carga
//   node scripts/load/run.mjs api [production]   sobe a API (dist/) com o ambiente de carga
//   node scripts/load/run.mjs api development    idem, em desenvolvimento (usado pelo seed de carga)
import { spawn } from 'node:child_process';
import { loadEnv } from './env.mjs';

const [command, mode = 'production'] = process.argv.slice(2);

function run(cmd, args, env) {
  return new Promise((resolve, reject) => {
    const child = spawn(cmd, args, { env, stdio: 'inherit', shell: process.platform === 'win32' });
    child.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`${cmd} saiu com ${code}`))));
  });
}

if (command === 'db') {
  const env = loadEnv('development');
  await run('npx', ['drizzle-kit', 'migrate'], env);
  await run('npx', ['tsx', 'src/db/seed.ts'], env);
} else if (command === 'api') {
  await run('node', ['dist/main'], loadEnv(mode));
} else {
  console.error('Comando inválido. Use: db | api [production|development]');
  process.exit(1);
}

// Uso: node scripts/load/k6.mjs <smoke|load|stress|login|login-mix|login-burst>
// Roda um cenário de test/load/ com o k6 pela imagem oficial do Docker (não precisa instalar o k6).
// O resumo vai para test/load/results/<cenário>.json.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { LOAD_PORT } from './env.mjs';

const SCENARIOS = ['smoke', 'load', 'stress', 'login', 'login-mix', 'login-burst'];
const scenario = process.argv[2];
if (!SCENARIOS.includes(scenario)) {
  console.error(`Cenário inválido. Use: ${SCENARIOS.join(' | ')}`);
  process.exit(1);
}

const dir = resolve('test/load');
if (!existsSync(resolve(dir, 'data.json'))) {
  console.error('Falta test/load/data.json. Rode antes: npm run load:seed');
  process.exit(1);
}
mkdirSync(resolve(dir, 'results'), { recursive: true });

const args = [
  'run', '--rm',
  '-v', `${dir}:/scripts`,
  '-w', '/scripts',
  // A API roda na máquina; de dentro do container ela é host.docker.internal
  ...(process.env.LOGIN_RATE ? ['-e', `LOGIN_RATE=${process.env.LOGIN_RATE}`] : []),
  '-e', `BASE_URL=${process.env.BASE_URL ?? `http://host.docker.internal:${LOAD_PORT}`}`,
  'grafana/k6:latest',
  'run', '--summary-export', `results/${scenario}.json`, `${scenario}.js`,
];
const child = spawn('docker', args, { stdio: 'inherit' });
child.on('exit', (code) => process.exit(code ?? 1));

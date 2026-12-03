// Login: só POST /auth/login, em taxa crescente (logins por segundo), cada um de um IP diferente.
// O login compara a senha com bcrypt (custo 12), que usa muita CPU: este cenário mede quantos
// logins por segundo a API aguenta e o quanto isso atrasa as outras rotas.
import { check } from 'k6';
import { data, login } from './lib.js';

const emails = [data.adminEmail, ...data.receptionistEmails, ...data.professionals.map((p) => p.email)];

export const options = {
  scenarios: {
    logins: {
      executor: 'ramping-arrival-rate',
      startRate: 1,
      timeUnit: '1s',
      preAllocatedVUs: 50,
      maxVUs: 300,
      stages: [
        { duration: '30s', target: 2 },
        { duration: '1m', target: 2 },
        { duration: '30s', target: 5 },
        { duration: '1m', target: 5 },
        { duration: '30s', target: 10 },
        { duration: '1m', target: 10 },
        { duration: '30s', target: 20 },
        { duration: '1m', target: 20 },
      ],
    },
  },
  thresholds: {
    // Acima da capacidade, a API recusa na hora com 429 (fila de senhas cheia) em vez de deixar
    // a espera crescer: o que importa é que nenhuma resposta passe da meta do RF01-NF05
    http_req_duration: ['p(95)<3000'],
    'checks{tipo:resposta}': ['rate==1'],
  },
};

export default function () {
  const res = login(emails[Math.floor(Math.random() * emails.length)]);
  check(res, { 'login → 200 ou 429 (fila cheia)': (r) => [200, 429].includes(r.status) }, { tipo: 'resposta' });
  check(res, { 'login aceito (200)': (r) => r.status === 200 }, { tipo: 'aceito' });
}

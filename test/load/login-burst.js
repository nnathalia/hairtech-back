// RF01-NF05: autenticação em menos de 3 s no percentil 95 com 20 usuários simultâneos.
// 20 usuários fazem login ao mesmo tempo, 5 vezes cada (100 logins, sempre 20 em andamento).
import { check } from 'k6';
import exec from 'k6/execution';
import { data, login } from './lib.js';

const emails = [data.adminEmail, ...data.receptionistEmails, ...data.professionals.map((p) => p.email)];

export const options = {
  scenarios: {
    vinte_simultaneos: {
      executor: 'per-vu-iterations',
      vus: 20,
      iterations: 5,
      maxDuration: '2m',
    },
  },
  thresholds: {
    'http_req_duration{name:POST /auth/login}': ['p(95)<3000'],
    checks: ['rate==1'],
  },
};

export default function () {
  const res = login(emails[exec.vu.idInTest % emails.length]);
  check(res, { 'login → 200': (r) => r.status === 200 });
}

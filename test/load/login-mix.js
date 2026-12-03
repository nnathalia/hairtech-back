// Pico de logins: uso normal (20 usuários com pausas) enquanto chegam logins em taxa fixa.
// Mede o quanto os logins (bcrypt na thread principal) atrasam as outras rotas.
// LOGIN_RATE: logins por segundo (padrão 2). Com 0, roda só o uso normal (a base de comparação).
import { check, sleep } from 'k6';
import exec from 'k6/execution';
import { data, login, loginAll, professionalAction, routeThresholds, staffAction } from './lib.js';

const emails = [data.adminEmail, ...data.receptionistEmails, ...data.professionals.map((p) => p.email)];
const LOGIN_RATE = Number(__ENV.LOGIN_RATE ?? 2);

export const options = {
  scenarios: {
    uso_normal: {
      executor: 'constant-vus',
      vus: 20,
      duration: '2m',
      exec: 'normal',
    },
    ...(LOGIN_RATE > 0 && {
      logins: {
        executor: 'constant-arrival-rate',
        rate: LOGIN_RATE,
        timeUnit: '1s',
        duration: '1m',
        startTime: '30s',
        preAllocatedVUs: 20,
        maxVUs: 200,
        exec: 'logins',
      },
    }),
  },
  thresholds: {
    'http_req_duration{scenario:uso_normal}': ['p(95)<500'],
    'http_req_duration{scenario:logins}': ['p(95)<2000'],
    ...routeThresholds(500),
  },
};

export const setup = loginAll;

export function normal(tokens) {
  const vu = exec.vu.idInTest;
  if (vu % 5 === 0) professionalAction(tokens.professionals[vu % tokens.professionals.length]);
  else staffAction(tokens.staff[vu % tokens.staff.length]);
  sleep(1 + Math.random() * 2);
}

export function logins() {
  const res = login(emails[Math.floor(Math.random() * emails.length)]);
  check(res, { 'login → 200': (r) => r.status === 200 });
}

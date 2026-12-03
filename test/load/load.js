// Carga: uso normal, com pausas de 1 a 3 s entre as ações (como uma pessoa usando o sistema).
// Sobe para 20 usuários simultâneos e depois para 50, bem acima do que um salão usa ao mesmo tempo.
// 80% dos usuários são recepção/administração e 20% são profissionais.
import { sleep } from 'k6';
import exec from 'k6/execution';
import { loginAll, professionalAction, routeThresholds, staffAction } from './lib.js';

export const options = {
  scenarios: {
    uso_normal: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '1m', target: 20 },
        { duration: '3m', target: 20 },
        { duration: '1m', target: 50 },
        { duration: '3m', target: 50 },
        { duration: '30s', target: 0 },
      ],
      gracefulRampDown: '10s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<500', 'p(99)<1000'],
    checks: ['rate>0.99'],
    ...routeThresholds(500),
  },
};

export const setup = loginAll;

export default function (tokens) {
  const vu = exec.vu.idInTest;
  if (vu % 5 === 0) professionalAction(tokens.professionals[vu % tokens.professionals.length]);
  else staffAction(tokens.staff[vu % tokens.staff.length]);
  sleep(1 + Math.random() * 2);
}

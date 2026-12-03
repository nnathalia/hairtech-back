// Estresse: as mesmas ações da carga, sem pausa, subindo em degraus até 200 usuários.
// Serve para achar o ponto em que a API satura (latência dispara ou aparecem erros).
// Os limites abaixo não interrompem o teste: o objetivo é ver até onde ela vai.
import exec from 'k6/execution';
import { loginAll, professionalAction, routeThresholds, staffAction } from './lib.js';

export const options = {
  scenarios: {
    degraus: {
      executor: 'ramping-vus',
      startVUs: 0,
      stages: [
        { duration: '30s', target: 10 },
        { duration: '1m', target: 10 },
        { duration: '30s', target: 25 },
        { duration: '1m', target: 25 },
        { duration: '30s', target: 50 },
        { duration: '1m', target: 50 },
        { duration: '30s', target: 100 },
        { duration: '1m', target: 100 },
        { duration: '30s', target: 200 },
        { duration: '1m', target: 200 },
        { duration: '30s', target: 0 },
      ],
      gracefulRampDown: '10s',
    },
  },
  thresholds: {
    http_req_failed: ['rate<0.01'],
    http_req_duration: ['p(95)<1000'],
    ...routeThresholds(1000),
  },
};

export const setup = loginAll;

export default function (tokens) {
  const vu = exec.vu.idInTest;
  if (vu % 5 === 0) professionalAction(tokens.professionals[vu % tokens.professionals.length]);
  else staffAction(tokens.staff[vu % tokens.staff.length]);
}

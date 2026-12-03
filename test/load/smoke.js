// Smoke: 2 usuários por 30 s. Confere que os cenários e os dados funcionam antes da carga.
import { sleep } from 'k6';
import exec from 'k6/execution';
import { loginAll, professionalAction, staffAction } from './lib.js';

export const options = {
  vus: 2,
  duration: '30s',
  thresholds: {
    checks: ['rate==1'],
    http_req_failed: ['rate==0'],
  },
};

export const setup = loginAll;

export default function (tokens) {
  if (exec.vu.idInTest % 2) staffAction(tokens.staff[0]);
  else professionalAction(tokens.professionals[0]);
  sleep(0.5);
}

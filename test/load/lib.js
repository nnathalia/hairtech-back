// Funções comuns aos cenários do k6. Os dados vêm de test/load/data.json (scripts/load/seed.mjs).
import http from 'k6/http';
import { check, group } from 'k6';
import exec from 'k6/execution';

export const BASE_URL = __ENV.BASE_URL || 'http://host.docker.internal:3100';
export const data = JSON.parse(open('./data.json'));

const ROUTES = [
  'GET /appointments?date',
  'GET /appointments/available-slots',
  'GET /customers?search',
  'GET /professionals?serviceId',
  'GET /notifications/unread-count',
  'GET /auth/me',
  'POST /appointments',
  'GET /appointments (profissional)',
];

/**
 * Per-route latency limits. Besides checking them, k6 only reports a metric per route when it
 * has a threshold, so this is also what puts each route in the summary used by the report.
 */
export function routeThresholds(p95 = 500) {
  return Object.fromEntries(ROUTES.map((r) => [`http_req_duration{name:${r}}`, [`p(95)<${p95}`]]));
}

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));

/**
 * One IP per iteration (sent in X-Forwarded-For; the API runs with TRUST_PROXY=1), so each
 * iteration is a different client and the per-IP rate limit does not cap the test.
 */
export function clientIp() {
  const n = exec.scenario.iterationInTest + 1;
  return `10.${(n >> 16) & 255}.${(n >> 8) & 255}.${n & 255}`;
}

function headers(token) {
  return {
    'Content-Type': 'application/json',
    'X-Forwarded-For': clientIp(),
    ...(token && { Authorization: `Bearer ${token}` }),
  };
}

export function get(path, token, name) {
  return http.get(`${BASE_URL}${path}`, { headers: headers(token), tags: { name: name || path } });
}

export function post(path, body, token, name) {
  return http.post(`${BASE_URL}${path}`, JSON.stringify(body), {
    headers: headers(token),
    tags: { name: name || path },
  });
}

export function login(email, ip) {
  return http.post(
    `${BASE_URL}/auth/login`,
    JSON.stringify({ email, password: data.password }),
    {
      headers: { 'Content-Type': 'application/json', 'X-Forwarded-For': ip || clientIp() },
      tags: { name: 'POST /auth/login' },
    },
  );
}

/** Logs every user in once (in setup), so the scenarios measure the routes, not bcrypt. */
export function loginAll() {
  const tokenOf = (email, i) => {
    const res = login(email, `10.250.0.${i + 1}`);
    if (res.status !== 200) throw new Error(`login de ${email} falhou: ${res.status} ${res.body}`);
    return res.json('accessToken');
  };
  const staffEmails = [data.adminEmail, ...data.receptionistEmails];
  return {
    staff: staffEmails.map(tokenOf),
    professionals: data.professionals.map((p, i) => tokenOf(p.email, i + 20)),
  };
}

/** Today in the salon's time zone plus `days`, as AAAA-MM-DD. */
export function day(days) {
  const now = new Date(Date.now() - 3 * 3600 * 1000); // America/Sao_Paulo, UTC-3, sem horário de verão
  now.setUTCDate(now.getUTCDate() + days);
  return now.toISOString().slice(0, 10);
}

const ok = (res, name, statuses = [200]) =>
  check(res, { [`${name} → ${statuses.join('/')}`]: (r) => statuses.includes(r.status) });

/**
 * One action of a receptionist (or admin), weighted by how often the front-end calls each
 * route: the day's agenda and the free slots are the most used screens.
 */
export function staffAction(token) {
  const pro = pick(data.professionals);
  const r = Math.random();

  if (r < 0.3) {
    group('agenda do dia', () => {
      const res = get(`/appointments?date=${day(randomInt(1, data.seedDays))}&limit=50`, token, 'GET /appointments?date');
      ok(res, 'agenda do dia');
    });
  } else if (r < 0.5) {
    group('horários livres', () => {
      const res = get(
        `/appointments/available-slots?professionalId=${pro.id}&serviceId=${pick(pro.serviceIds)}&date=${day(randomInt(1, 60))}`,
        token,
        'GET /appointments/available-slots',
      );
      ok(res, 'horários livres');
    });
  } else if (r < 0.65) {
    group('buscar cliente', () => {
      const term = pick(['ana', 'souza', 'mar', 'costa', 'lima', 'rafa', 'helena', 'nunes']);
      ok(get(`/customers?search=${term}&limit=20`, token, 'GET /customers?search'), 'buscar cliente');
    });
  } else if (r < 0.75) {
    group('profissionais do serviço', () => {
      ok(get(`/professionals?serviceId=${pick(data.serviceIds)}&limit=100`, token, 'GET /professionals?serviceId'), 'profissionais');
    });
  } else if (r < 0.9) {
    group('notificações', () => {
      ok(get('/notifications/unread-count', token, 'GET /notifications/unread-count'), 'notificações');
    });
  } else if (r < 0.95) {
    group('usuário logado', () => {
      ok(get('/auth/me', token, 'GET /auth/me'), 'me');
    });
  } else {
    group('criar agendamento', () => {
      // Dias depois do seed ficam livres; 409 (horário já ocupado por outro VU) é resposta válida
      const res = post(
        '/appointments',
        {
          customerId: pick(data.customerIds),
          serviceId: pick(pro.serviceIds),
          professionalId: pro.id,
          date: day(randomInt(data.seedDays + 1, data.seedDays + 120)),
          startTime: `${String(randomInt(8, 16)).padStart(2, '0')}:${pick(['00', '30'])}`,
        },
        token,
        'POST /appointments',
      );
      ok(res, 'criar agendamento', [201, 409]);
    });
  }
}

/** One action of a professional: their own agenda and notifications. */
export function professionalAction(token) {
  if (Math.random() < 0.6) {
    ok(get(`/appointments?dateFrom=${day(1)}&dateTo=${day(7)}&limit=50`, token, 'GET /appointments (profissional)'), 'agenda do profissional');
  } else {
    ok(get('/notifications/unread-count', token, 'GET /notifications/unread-count'), 'notificações');
  }
}

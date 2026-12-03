// Massa de dados dos testes de carga, criada pela própria API (respeita as regras de negócio).
// Precisa da API de carga em desenvolvimento: node scripts/load/run.mjs api development
// Grava os IDs em test/load/data.json, lido pelos cenários do k6.
//
// Cria: turno padrão 08:00–18:00, 3 especialidades, 2 categorias, 6 serviços, 8 profissionais
// (todos os dias da semana), 4 recepcionistas, 2.000 clientes e cerca de 3.600 agendamentos
// futuros (dias 1 a 45). Os dias 46 em diante ficam livres para os cenários que criam agendamentos.
import { writeFileSync } from 'node:fs';
import { LOAD_ADMIN_EMAIL, LOAD_PASSWORD, LOAD_PORT } from './env.mjs';

const BASE = `http://localhost:${LOAD_PORT}`;
const CUSTOMERS = Number(process.env.SEED_CUSTOMERS ?? 2000);
const SEED_DAYS = Number(process.env.SEED_DAYS ?? 45);

let ipCounter = 0;
// Um IP por requisição, para o seed não esbarrar no limite por IP (a API roda com TRUST_PROXY=1)
const nextIp = () => `10.200.${(++ipCounter >> 8) & 255}.${ipCounter & 255}`;

async function api(method, path, body, token) {
  const res = await fetch(BASE + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-Forwarded-For': nextIp(),
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const text = await res.text();
  const data = text ? JSON.parse(text) : null;
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status}: ${text}`);
  return data;
}

/** Runs fn over items with at most `size` requests at the same time. */
async function pool(items, size, fn) {
  const results = [];
  let i = 0;
  await Promise.all(
    Array.from({ length: size }, async () => {
      while (i < items.length) {
        const index = i++;
        results[index] = await fn(items[index], index);
      }
    }),
  );
  return results;
}

const login = async (email) =>
  (await api('POST', '/auth/login', { email, password: LOAD_PASSWORD })).accessToken;

/** Today in the salon's time zone, plus `days`, as AAAA-MM-DD. */
function dayFromToday(days) {
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Sao_Paulo' });
  const d = new Date(`${today}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const FIRST = ['Ana', 'Bruna', 'Carla', 'Daniela', 'Eduardo', 'Fernanda', 'Gabriel', 'Helena',
  'Igor', 'Julia', 'Lucas', 'Marina', 'Natalia', 'Otavio', 'Paula', 'Rafael', 'Sofia', 'Tiago',
  'Vanessa', 'Yasmin'];
const LAST = ['Souza', 'Costa', 'Lima', 'Pereira', 'Almeida', 'Ribeiro', 'Carvalho', 'Gomes',
  'Martins', 'Rocha', 'Barbosa', 'Teixeira', 'Moreira', 'Cardoso', 'Nunes'];
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
// Nomes só com letras (regra do cadastro): o sufixo diferencia os repetidos
const personName = (i) =>
  `${FIRST[i % FIRST.length]} ${LAST[Math.floor(i / FIRST.length) % LAST.length]} ` +
  `${LETTERS[Math.floor(i / 300) % 26]}${LETTERS[Math.floor(i / 7800) % 26]}`.trim();

async function main() {
  const admin = await login(LOAD_ADMIN_EMAIL);
  console.log('admin logado');

  await api('PUT', '/default-shift', { timeRanges: [{ startTime: '08:00', endTime: '18:00' }] }, admin);

  const specialties = await pool(['Cabeleireiro', 'Colorista', 'Manicure'], 3, (name) =>
    api('POST', '/specialties', { name }, admin),
  );
  const categories = await pool(['Cabelo', 'Unhas'], 2, (name) =>
    api('POST', '/categories', { name }, admin),
  );
  const [hair, color, nails] = specialties.map((s) => s.id);
  const serviceDefs = [
    ['Corte feminino', categories[0].id, hair, 60, 90],
    ['Corte masculino', categories[0].id, hair, 30, 50],
    ['Escova', categories[0].id, hair, 60, 70],
    ['Coloracao completa', categories[0].id, color, 60, 250],
    ['Mechas', categories[0].id, color, 60, 320],
    ['Manicure', categories[1].id, nails, 30, 40],
  ];
  const services = await pool(serviceDefs, 3, ([name, categoryId, specialtyId, durationMinutes, price]) =>
    api('POST', '/services', { name, categoryId, specialtyId, durationMinutes, price }, admin),
  );
  console.log(`${services.length} serviços`);

  const ALL_DAYS = ['MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY'];
  const proSpecialties = [[hair], [hair, color], [color], [nails], [hair], [hair, color], [nails], [hair, color, nails]];

  // Cria o usuário e define a senha pelo primeiro acesso (token só vem em development)
  async function createUser(name, email, role, professional) {
    const { user, firstAccessToken } = await api('POST', '/users', { name, email, role, professional }, admin);
    await api('POST', '/auth/first-access', {
      token: firstAccessToken,
      password: LOAD_PASSWORD,
      confirmPassword: LOAD_PASSWORD,
    });
    return user;
  }

  const professionals = await pool(proSpecialties, 4, (specialtyIds, i) =>
    createUser(`Profissional ${LETTERS[i]}`, `profissional${i + 1}.carga@exemplo.com`, 'PROFESSIONAL', {
      specialtyIds,
      workDays: ALL_DAYS,
    }),
  );
  const receptionists = await pool([0, 1, 2, 3], 4, (_, i) =>
    createUser(`Recepcao ${LETTERS[i]}`, `recepcao${i + 1}.carga@exemplo.com`, 'RECEPTIONIST'),
  );
  console.log(`${professionals.length} profissionais, ${receptionists.length} recepcionistas`);

  const customers = await pool([...Array(CUSTOMERS).keys()], 20, (i) =>
    api('POST', '/customers', { name: personName(i), phone: `1198${String(i).padStart(7, '0')}` }, admin),
  );
  console.log(`${customers.length} clientes`);

  // Serviços que cada profissional pode atender (pela especialidade)
  const pros = professionals.map((u) => ({
    id: u.professional.id,
    userEmail: u.email,
    services: services.filter((s) => u.professional.specialties.some((sp) => sp.id === s.specialty.id)),
  }));

  // Um agendamento por hora, das 08:00 às 17:00, para cada profissional, nos dias 1 a SEED_DAYS
  const jobs = [];
  for (let day = 1; day <= SEED_DAYS; day++) {
    for (const [p, pro] of pros.entries()) {
      for (let hour = 8; hour < 18; hour++) {
        jobs.push({ day, pro, hour, n: jobs.length, p });
      }
    }
  }
  const created = await pool(jobs, 20, ({ day, pro, hour, n }) =>
    api('POST', '/appointments', {
      customerId: customers[n % customers.length].id,
      serviceId: pro.services[n % pro.services.length].id,
      professionalId: pro.id,
      date: dayFromToday(day),
      startTime: `${String(hour).padStart(2, '0')}:00`,
    }, admin),
  );
  console.log(`${created.length} agendamentos`);

  writeFileSync(
    'test/load/data.json',
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        password: LOAD_PASSWORD,
        adminEmail: LOAD_ADMIN_EMAIL,
        receptionistEmails: receptionists.map((u) => u.email),
        professionals: pros.map((p) => ({ id: p.id, email: p.userEmail, serviceIds: p.services.map((s) => s.id) })),
        serviceIds: services.map((s) => s.id),
        customerIds: customers.map((c) => c.id),
        appointmentIds: created.map((a) => a.id),
        seedDays: SEED_DAYS,
      },
      null,
      2,
    ),
  );
  console.log('test/load/data.json gravado');
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});

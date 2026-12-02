import 'dotenv/config';
import { hash } from 'bcryptjs';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { BCRYPT_ROUNDS, checkPasswordStrength } from '../auth/password/password-policy';
import { users } from './schema';

async function main() {
  const name = process.env.ADMIN_NAME ?? 'Administrador';
  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;

  if (!email || !password) {
    throw new Error('Defina ADMIN_EMAIL e ADMIN_PASSWORD no .env');
  }

  const problems = checkPasswordStrength(password);
  if (problems.length) {
    throw new Error(`ADMIN_PASSWORD é fraca:\n- ${problems.join('\n- ')}`);
  }

  if (!process.env.DATABASE_URL) {
    throw new Error('Defina DATABASE_URL no .env');
  }

  // Same connection string as the app, so there is a single place to configure the database
  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  const db = drizzle(pool);

  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing) {
    console.log(`Administrador ${email} já existe.`);
  } else {
    await db.insert(users).values({
      name,
      email,
      passwordHash: await hash(password, BCRYPT_ROUNDS),
      passwordSetAt: new Date(),
      role: 'ADMIN',
    });
    console.log(`Administrador ${email} criado.`);
  }

  await pool.end();
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

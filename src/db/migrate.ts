import 'dotenv/config';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

/**
 * Applies the pending migrations from the drizzle/ folder.
 * Used in production (Docker image), where drizzle-kit is not installed. It writes to the same
 * control table as `npm run db:migrate` (drizzle.__drizzle_migrations), so both can be mixed.
 */
async function main() {
  if (!process.env.DATABASE_URL) {
    throw new Error('Defina DATABASE_URL no .env');
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL });
  try {
    await migrate(drizzle(pool), { migrationsFolder: 'drizzle' });
    console.log('Migrações aplicadas.');
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

import 'dotenv/config';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';
import { env } from '../config/env';

async function runMigrations(): Promise<void> {
  const pool = new Pool({ connectionString: env.DATABASE_URL });
  const db = drizzle(pool);

  console.log('⏳ Running Drizzle migrations...');
  const migrationsFolder = path.resolve(__dirname, 'migrations');
  await migrate(db, { migrationsFolder });
  console.log('✅ Migrations completed successfully.');

  await pool.end();
}

runMigrations().catch((err: unknown) => {
  console.error('❌ Migration failed:', err);
  process.exit(1);
});

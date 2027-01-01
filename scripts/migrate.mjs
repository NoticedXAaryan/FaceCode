import pg from 'pg';
import { migrate } from '../lib/migrate.mjs';

if (!process.env.DATABASE_URL) {
  console.error('DATABASE_URL is not set. Production needs a Postgres database; see .env.example.');
  process.exit(1);
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
try {
  const applied = await migrate((text, params) => client.query(text, params));
  console.log(applied.length ? `Applied: ${applied.join(', ')}` : 'Database is up to date.');
} finally {
  await client.end();
}

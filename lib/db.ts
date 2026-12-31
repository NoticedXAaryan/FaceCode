import 'server-only';
import { mkdir } from 'node:fs/promises';
import { migrate } from './migrate.mjs';

type Row = Record<string, unknown>;
export type Query = <T = Row>(text: string, params?: unknown[]) => Promise<T[]>;
type Db = { query: Query; tx: <T>(fn: (q: Query) => Promise<T>) => Promise<T>; close: () => Promise<void> };

async function connectPostgres(url: string): Promise<Db> {
  const { default: pg } = await import('pg');
  const pool = new pg.Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10_000 });
  pool.on('error', (error) => console.error('Idle database connection failed', error));
  return {
    query: async <T,>(text: string, params?: unknown[]) => (await pool.query(text, params)).rows as T[],
    tx: async (fn) => {
      const client = await pool.connect();
      try {
        await client.query('begin');
        const result = await fn(async <T,>(t: string, p?: unknown[]) => (await client.query(t, p)).rows as T[]);
        await client.query('commit');
        return result;
      } catch (error) {
        await client.query('rollback').catch(() => {});
        throw error;
      } finally {
        client.release();
      }
    },
    close: () => pool.end(),
  };
}

/** Zero-setup Postgres for development and tests. */
async function connectEmbedded(): Promise<Db> {
  const { PGlite } = await import('@electric-sql/pglite');
  const memory = process.env.NODE_ENV === 'test';
  if (!memory) await mkdir('.data', { recursive: true });
  const lite = await PGlite.create(memory ? 'memory://' : '.data/facecode');
  await migrate((t: string, p?: unknown[]) => lite.query(t, p) as Promise<{ rows: Row[] }>, (t: string) => lite.exec(t));
  return {
    query: async <T,>(text: string, params?: unknown[]) => (await lite.query<T>(text, params)).rows,
    tx: (fn) =>
      lite.transaction((t) => fn(async <T,>(text: string, params?: unknown[]) => (await t.query<T>(text, params)).rows)),
    close: () => lite.close(),
  };
}

// Kept on globalThis so hot reload does not open a second database.
const store = globalThis as unknown as { fcDb?: Promise<Db> };

function db(): Promise<Db> {
  if (!store.fcDb) {
    const url = process.env.DATABASE_URL;
    if (!url && process.env.NODE_ENV === 'production') throw new Error('DATABASE_URL is not set. See .env.example.');
    store.fcDb = url ? connectPostgres(url) : connectEmbedded();
    store.fcDb.catch(() => (store.fcDb = undefined));
  }
  return store.fcDb;
}

export const q: Query = async (text, params) => (await db()).query(text, params);
export const tx = async <T,>(fn: (q: Query) => Promise<T>): Promise<T> => (await db()).tx(fn);
export const closeDb = async () => {
  const open = store.fcDb;
  store.fcDb = undefined;
  if (open) await (await open).close();
};

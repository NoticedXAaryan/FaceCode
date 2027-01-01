import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

/**
 * Applies db/migrations/*.sql in order, each in its own transaction.
 * @param {(text: string, params?: unknown[]) => Promise<{ rows: any[] }>} query runs on ONE connection
 * @param {(text: string) => Promise<unknown>} [exec] runs several statements at once
 * @returns {Promise<string[]>}
 */
export async function migrate(query, exec = query) {
  const dir = join(process.cwd(), 'db/migrations');
  await exec(`create schema if not exists fc;
    create table if not exists fc.migrations (name text primary key, applied_at timestamptz not null default now());`);
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();
  const applied = [];
  for (const name of files) {
    await exec('begin');
    try {
      // Two deploys at once: the second waits here, then sees the work is done.
      await exec('lock table fc.migrations in exclusive mode');
      const { rows } = await query('select 1 from fc.migrations where name = $1', [name]);
      if (!rows.length) {
        await exec(await readFile(join(dir, name), 'utf8'));
        await query('insert into fc.migrations (name) values ($1)', [name]);
        applied.push(name);
      }
      await exec('commit');
    } catch (error) {
      await exec('rollback');
      throw error;
    }
  }
  return applied;
}

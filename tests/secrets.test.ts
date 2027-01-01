import { beforeEach, expect, it, vi } from 'vitest';

const face = [Array.from({ length: 128 }, (_, i) => i / 1000), Array.from({ length: 128 }, (_, i) => -i / 1000)];
const load = async (env: Record<string, string>) => {
  vi.resetModules();
  vi.unstubAllEnvs();
  for (const [k, v] of Object.entries({ APP_SECRET: '', DATABASE_URL: '', NODE_ENV: 'production', ...env })) vi.stubEnv(k, v);
  return import('@/lib/crypto');
};
const DB = 'postgres://app:a-long-random-pass@db.example.com/app';
const SECRET = 'x'.repeat(40);
beforeEach(() => void vi.unstubAllEnvs());

it('keeps faces readable when APP_SECRET is added later', async () => {
  const sealed = (await load({ DATABASE_URL: DB })).sealTemplates('u1', face);
  const later = await load({ DATABASE_URL: DB, APP_SECRET: SECRET });
  expect(later.openTemplates('u1', sealed)).toHaveLength(2);
  // New data uses only the new secret.
  const fresh = later.sealTemplates('u1', face);
  const before = await load({ DATABASE_URL: DB });
  expect(() => before.openTemplates('u1', fresh)).toThrow();
});

it('refuses to run in production on a guessable secret', async () => {
  for (const env of [{} as Record<string, string>, { DATABASE_URL: 'postgres://postgres:short@localhost/x' }, { APP_SECRET: 'too short', DATABASE_URL: DB }]) {
    const { sealTemplates } = await load(env);
    expect(() => sealTemplates('u1', face)).toThrow(/APP_SECRET/);
  }
});

import { afterAll, vi } from 'vitest';

// A cookie jar standing in for the browser. `as()` in helpers.ts swaps jars.
export const browser = { jar: new Map<string, string>() };

vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (browser.jar.has(name) ? { name, value: browser.jar.get(name) } : undefined),
    set: (name: string, value: string) => void browser.jar.set(name, value),
    delete: (arg: string | { name: string }) => void browser.jar.delete(typeof arg === 'string' ? arg : arg.name),
  }),
  headers: async () => new Headers({ host: 'localhost:3000' }),
}));
// Outside a React render there is nothing to memoise per request.
vi.mock('react', async (original) => ({ ...(await original<object>()), cache: <T>(fn: T) => fn }));
vi.mock('next/server', async (original) => ({
  ...(await original<object>()),
  after: (fn: () => unknown) => void pending.push(Promise.resolve(fn())),
}));

export const pending: Promise<unknown>[] = [];

afterAll(async () => (await import('@/lib/db')).closeDb());

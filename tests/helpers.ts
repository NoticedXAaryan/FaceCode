import { NextRequest } from 'next/server';
import { browser } from './setup';

type Handler = (req: NextRequest, ctx: { params: Promise<never> }) => Promise<Response>;
type Module = Partial<Record<'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', Handler>>;

export async function call(
  mod: Module,
  method: keyof Module,
  { params = {}, body, headers = {}, url = 'http://localhost:3000/' }: { params?: object; body?: unknown; headers?: Record<string, string>; url?: string } = {},
) {
  const res = await mod[method]!(
    new NextRequest(url, {
      method,
      headers: { host: 'localhost:3000', origin: 'http://localhost:3000', ...headers },
      body: body === undefined ? undefined : body instanceof Uint8Array ? (body as BodyInit) : JSON.stringify(body),
    }),
    { params: Promise.resolve(params as never) },
  );
  const text = await res.text();
  let data: any = text; // eslint-disable-line @typescript-eslint/no-explicit-any
  try {
    data = JSON.parse(text);
  } catch {}
  return { status: res.status, data, headers: res.headers };
}

export type Actor = { jar: Map<string, string>; id: string; username: string; email: string };

/** Everything after this call happens as that person. */
export const as = (actor: Actor | null) => void (browser.jar = actor?.jar ?? new Map());

/** A made-up face: a fixed direction per person plus a little noise per capture. */
export function face(person: number, noise = 0): number[] {
  let seed = person * 7919 + 1;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5);
  return Array.from({ length: 128 }, () => rnd() * 0.3 + (noise ? (Math.random() - 0.5) * noise : 0));
}

export async function person(username: string, seed?: number): Promise<Actor> {
  const jar = new Map<string, string>();
  browser.jar = jar;
  const email = `${username}@example.com`;
  const ok = async (p: Promise<{ status: number; data: unknown }>) => {
    const r = await p;
    if (r.status !== 200) throw new Error(`Setup failed: ${r.status} ${JSON.stringify(r.data)}`);
  };
  await ok(call(await import('@/app/api/auth/signup/route'), 'POST', { body: { name: username, email, password: 'correct horse 1' }, headers: { 'x-real-ip': username } }));
  await ok(call(await import('@/app/api/me/route'), 'PATCH', { body: { name: username, username, adult: true } }));
  if (seed !== undefined) {
    await ok(call(await import('@/app/api/me/face/route'), 'PUT', { body: { consent: true, templates: [face(seed, 0.02), face(seed, 0.02), face(seed, 0.02)] } }));
  }
  const { currentUser } = await import('@/lib/auth');
  return { jar, id: (await currentUser())!.id, username, email };
}

export async function newCircle(owner: Actor, over: object = {}) {
  as(owner);
  const { data } = await call(await import('@/app/api/circles/route'), 'POST', {
    body: { name: 'Design Club', description: '', emoji: '🎨', color: 'sun', ends_at: null, ...over },
  });
  const { getMyCircle } = await import('@/lib/circles');
  return (await getMyCircle(owner.id, data.id))!;
}

export async function join(actor: Actor, code: string) {
  as(actor);
  return call(await import('@/app/api/circles/join/route'), 'POST', { body: { code } });
}

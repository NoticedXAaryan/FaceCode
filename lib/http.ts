import 'server-only';
import { NextResponse, type NextRequest } from 'next/server';
import { z } from 'zod';
import { currentUser, type User } from './auth';
import { q } from './db';

export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public field?: string,
  ) {
    super(message);
  }
}

export const clientIp = (req: NextRequest) =>
  req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? 'local';

/** Fixed window, stored in Postgres so it holds across serverless instances. */
export async function rateLimit(key: string, max: number, seconds: number) {
  const [row] = await q<{ hits: number }>(
    `insert into fc.rate_limits as r (key) values ($1)
     on conflict (key) do update set
       hits = case when r.window_start < now() - make_interval(secs => $2) then 1 else r.hits + 1 end,
       window_start = case when r.window_start < now() - make_interval(secs => $2) then now() else r.window_start end
     returning hits`,
    [key, seconds],
  );
  if (row!.hits > max) throw new HttpError(429, 'That’s a lot of tries. Wait a little and try again.');
}

/** Browsers always send Origin on cross-site writes, so a mismatch is a forged request. */
function assertSameOrigin(req: NextRequest) {
  const origin = req.headers.get('origin');
  if (!origin) return;
  const host = req.headers.get('x-forwarded-host') ?? req.headers.get('host');
  let from: string | null = null;
  try {
    from = new URL(origin).host;
  } catch {}
  if (from !== host) throw new HttpError(403, 'This request came from another site.');
}

export async function parse<S extends z.ZodType>(req: NextRequest, schema: S): Promise<z.output<S>> {
  if (Number(req.headers.get('content-length') ?? 0) > 100_000) throw new HttpError(413, 'That’s too much data.');
  const body = await req.json().catch(() => {
    throw new HttpError(400, 'That request wasn’t readable.');
  });
  const result = schema.safeParse(body);
  if (result.success) return result.data;
  const issue = result.error.issues[0]!;
  throw new HttpError(422, issue.message, issue.path.join('.'));
}

type Context<P> = { params: Promise<P> };
type Args<P, U> = { req: NextRequest; params: P; user: U };

function wrap<P, U>(getUser: () => Promise<U>, handler: (args: Args<P, U>) => Promise<unknown>) {
  return async (req: NextRequest, ctx: Context<P>) => {
    try {
      if (req.method !== 'GET') assertSameOrigin(req);
      const result = await handler({ req, params: await ctx.params, user: await getUser() });
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true });
    } catch (error) {
      if (error instanceof HttpError) {
        return NextResponse.json({ error: error.message, field: error.field }, { status: error.status });
      }
      console.error(`${req.method} ${req.nextUrl.pathname} failed`, error);
      return NextResponse.json({ error: 'Something broke on our side. Try again in a moment.' }, { status: 500 });
    }
  };
}

export const publicRoute = <P = object>(handler: (args: Args<P, User | null>) => Promise<unknown>) =>
  wrap<P, User | null>(currentUser, handler);

export const userRoute = <P = object>(handler: (args: Args<P, User>) => Promise<unknown>) =>
  wrap<P, User>(async () => {
    const user = await currentUser();
    if (!user) throw new HttpError(401, 'Sign in to continue.');
    return user;
  }, handler);

/** A malformed id can't match anything; answering 404 keeps Postgres from raising a cast error. */
export function uuid(value: string): string {
  if (!z.uuid().safeParse(value).success) throw new HttpError(404, 'Not found.');
  return value;
}

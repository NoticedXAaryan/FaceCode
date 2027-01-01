import 'server-only';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { cache } from 'react';
import type { Color } from './constants';
import { randomToken, sha256 } from './crypto';
import { q } from './db';
import { secureCookies } from './env';
import { housekeeping } from './housekeeping';
import { emptyTrash } from './storage';

const COOKIE = 'fc_session';
const DAYS = 60;

export type User = {
  id: string;
  email: string;
  email_verified: boolean;
  has_password: boolean;
  username: string | null;
  name: string;
  headline: string;
  bio: string;
  color: Color;
  is_public: boolean;
  avatar_id: string | null;
  has_face: boolean;
  created_at: Date;
};

export async function createSession(userId: string) {
  const token = randomToken();
  await q(
    `insert into fc.sessions (token_hash, user_id, expires_at) values ($1, $2, now() + make_interval(days => $3))`,
    [sha256(token), userId, DAYS],
  );
  // Sessions last 60 days at most, so signing in is a good enough sign of life.
  await q('update fc.users set last_seen_at = now() where id = $1', [userId]);
  await housekeeping();
  after(() => emptyTrash());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: secureCookies(),
    path: '/',
    maxAge: DAYS * 86400,
  });
}

export const currentTokenHash = async () => sha256((await cookies()).get(COOKIE)?.value ?? '');

export async function endSession() {
  await q('delete from fc.sessions where token_hash = $1', [await currentTokenHash()]);
  (await cookies()).delete(COOKIE);
}

/** Signs out every other device. */
export const endOtherSessions = async (userId: string) =>
  q('delete from fc.sessions where user_id = $1 and token_hash <> $2', [userId, await currentTokenHash()]);

export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const [user] = await q<User>(
    `select u.id, u.email, u.email_verified_at is not null as email_verified, u.password_hash is not null as has_password,
            u.username, u.name, u.headline, u.bio, u.color, u.is_public, u.avatar_id, u.created_at,
            exists (select 1 from fc.faces f where f.user_id = u.id) as has_face
     from fc.sessions s join fc.users u on u.id = s.user_id
     where s.token_hash = $1 and s.expires_at > now()`,
    [sha256(token)],
  );
  return user ?? null;
});

/** For pages: signed in and with a finished card, or sent to where that happens. */
export async function requireUser(path: string): Promise<User & { username: string }> {
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(path)}`);
  if (!user.username) redirect(`/welcome?next=${encodeURIComponent(path)}`);
  return user as User & { username: string };
}

/** Origin as the visitor sees it, for links and QR codes shown on the page. */
export async function requestOrigin(): Promise<string> {
  const h = await headers();
  const host = h.get('x-forwarded-host') ?? h.get('host') ?? 'localhost:3000';
  const proto = h.get('x-forwarded-proto')?.split(',')[0] ?? (host.startsWith('localhost') ? 'http' : 'https');
  return `${proto}://${host}`;
}

import { afterEach, describe, expect, it, vi } from 'vitest';
import * as forgot from '@/app/api/auth/forgot/route';
import * as googleStart from '@/app/api/auth/google/route';
import * as googleBack from '@/app/api/auth/google/callback/route';
import * as login from '@/app/api/auth/login/route';
import * as logout from '@/app/api/auth/logout/route';
import * as reset from '@/app/api/auth/reset/route';
import * as signup from '@/app/api/auth/signup/route';
import * as verify from '@/app/api/auth/verify/route';
import * as avatar from '@/app/api/me/avatar/route';
import * as avatars from '@/app/api/avatars/[id]/route';
import * as password from '@/app/api/me/password/route';
import * as me from '@/app/api/me/route';
import { currentUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { createEmailToken } from '@/lib/mail';
import { as, call, join, newCircle, person } from './helpers';

const signIn = async (email: string, pass: string, ip = 'x') => {
  as(null);
  return (await call(login, 'POST', { body: { email, password: pass }, headers: { 'x-real-ip': ip } })).status;
};
afterEach(() => vi.unstubAllEnvs());

describe('passwords and sessions', () => {
  it('signs in, stays in, signs out', async () => {
    const p = await person('sam');
    expect(await signIn('SAM@example.com', 'correct horse 1')).toBe(200);
    expect((await currentUser())!.username).toBe('sam');
    await call(logout, 'POST');
    expect(await currentUser()).toBeNull();
    expect(await signIn(p.email, 'wrong')).toBe(401);
    expect(await signIn('nobody@example.com', 'wrong')).toBe(401);
  });

  it('refuses duplicates, weak passwords and forged origins', async () => {
    as(null);
    const body = { name: 'Sam', email: 'sam@example.com', password: 'correct horse 1' };
    expect((await call(signup, 'POST', { body })).status).toBe(409);
    expect((await call(signup, 'POST', { body: { ...body, email: 'n@example.com', password: 'aaaaaaaaaaaa' } })).status).toBe(422);
    expect((await call(signup, 'POST', { body, headers: { origin: 'https://evil.example' } })).status).toBe(403);
  });

  it('slows down guessing', async () => {
    const tries = [];
    for (let i = 0; i < 12; i++) tries.push(await signIn('sam@example.com', 'nope', 'attacker'));
    expect(tries.slice(0, 10)).toEqual(Array(10).fill(401));
    expect(tries.at(-1)).toBe(429);
    expect(await signIn('sam@example.com', 'correct horse 1', 'elsewhere')).toBe(200);
  });

  it('signs out other devices when the password changes', async () => {
    const p = await person('dana');
    const oldJar = p.jar;
    expect(await signIn(p.email, 'correct horse 1', 'd')).toBe(200);
    expect((await call(password, 'PUT', { body: { current: 'bad', next: 'another horse 2' } })).status).toBe(403);
    expect((await call(password, 'PUT', { body: { current: 'correct horse 1', next: 'another horse 2' } })).status).toBe(200);
    expect(await currentUser()).not.toBeNull();
    as({ ...p, jar: oldJar });
    expect(await currentUser()).toBeNull();
  });

  it('resets once, with a link that expires', async () => {
    const p = await person('ravi');
    const use = async (token: string) => (await call(reset, 'POST', { body: { token, password: 'brand new pass 3' } })).status;
    const token = await createEmailToken(p.id, 'reset', 1);
    as(null);
    expect(await use(token)).toBe(200);
    expect(await use(token)).toBe(410);
    expect((await currentUser())!.email_verified).toBe(true);
    as(p);
    expect(await currentUser()).toBeNull();
    const old = await createEmailToken(p.id, 'reset', 1);
    await q(`update fc.email_tokens set expires_at = now() - interval '1 second'`);
    expect(await use(old)).toBe(410);
    const wrongKind = await createEmailToken(p.id, 'verify', 1);
    expect(await use(wrongKind)).toBe(410);
    expect((await call(verify, 'PUT', { body: { token: wrongKind } })).status).toBe(200);
  });

  it('answers the same whether or not the account exists', async () => {
    as(null);
    const a = await call(forgot, 'POST', { body: { email: 'ravi@example.com' } });
    const b = await call(forgot, 'POST', { body: { email: 'ghost@example.com' } });
    expect([a.status, a.data]).toEqual([b.status, b.data]);
  });
});

describe('Google', () => {
  async function google(claims: object, tamper = false) {
    vi.stubEnv('GOOGLE_CLIENT_ID', 'client');
    vi.stubEnv('GOOGLE_CLIENT_SECRET', 'secret');
    const token = `x.${Buffer.from(JSON.stringify({ iss: 'https://accounts.google.com', aud: 'client', email_verified: true, name: 'G', ...claims })).toString('base64url')}.x`;
    const spy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ id_token: token }));
    as(null);
    const start = await call(googleStart, 'GET', { url: 'http://localhost:3000/api/auth/google?next=/join/abc' });
    const state = new URL(start.headers.get('location')!).searchParams.get('state')!;
    const back = await call(googleBack, 'GET', { url: `http://localhost:3000/api/auth/google/callback?code=c&state=${tamper ? 'forged' : state}` });
    spy.mockRestore();
    return back.headers.get('location');
  }

  it('creates an account and returns to where you were', async () => {
    expect(await google({ sub: '1', email: 'New@gmail.com' })).toBe('http://localhost:3000/join/abc');
    expect((await currentUser())!.email).toBe('new@gmail.com');
  });

  it('rejects forged state, other apps’ tokens and unverified emails', async () => {
    const failed = 'http://localhost:3000/login?error=google';
    expect(await google({ sub: '2', email: 'a@gmail.com' }, true)).toBe(failed);
    expect(await google({ sub: '2', email: 'a@gmail.com', aud: 'other' })).toBe(failed);
    expect(await google({ sub: '2', email: 'a@gmail.com', email_verified: false })).toBe(failed);
  });

  it('locks out whoever registered your address before you did', async () => {
    const squatter = await person('squatter');
    await google({ sub: '3', email: squatter.email });
    expect((await currentUser())!.id).toBe(squatter.id);
    as(squatter);
    expect(await currentUser()).toBeNull();
    expect(await signIn(squatter.email, 'correct horse 1', 'sq')).toBe(401);
  });
});

describe('account', () => {
  it('needs name, username and age before anything else', async () => {
    as(null);
    await call(signup, 'POST', { body: { name: 'Kid', email: 'kid@example.com', password: 'correct horse 1' }, headers: { 'x-real-ip': 'k' } });
    expect((await call(me, 'PATCH', { body: { name: 'Kid', username: 'kid' } })).status).toBe(422);
    expect((await call(me, 'PATCH', { body: { name: 'Kid', username: 'SAM', adult: true } })).status).toBe(409);
    expect((await join({ jar: (await import('./setup')).browser.jar, id: '', username: '', email: '' }, 'x')).status).toBe(403);
  });

  it('cannot change fields it should not', async () => {
    const p = await person('mallory');
    as(p);
    await call(me, 'PATCH', { body: { headline: 'hi', email: 'root@example.com', id: 'x' } });
    const user = await currentUser();
    expect([user!.email, user!.headline]).toEqual([p.email, 'hi']);
  });

  it('stores photos only if they are photos, and replaces old ones', async () => {
    const p = await person('photo');
    as(p);
    expect((await call(avatar, 'PUT', { body: new TextEncoder().encode('<svg onload=alert(1)>') })).status).toBe(415);
    const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 1, 2, 3]);
    const first = (await call(avatar, 'PUT', { body: jpeg })).data.avatar_id;
    expect((await call(avatars, 'GET', { params: { id: first } })).headers.get('content-type')).toBe('image/jpeg');
    await call(avatar, 'PUT', { body: jpeg });
    expect((await call(avatars, 'GET', { params: { id: first } })).status).toBe(404);
    expect((await call(avatars, 'GET', { params: { id: 'nonsense' } })).status).toBe(404);
  });

  it('deletes everything, and hands circles over', async () => {
    const owner = await person('owner', 70);
    const next = await person('heir');
    const shared = await newCircle(owner);
    const solo = await newCircle(owner);
    await join(next, shared.invite_code);
    as(owner);
    expect((await call(me, 'DELETE', { body: { confirm: 'wrong' } })).status).toBe(403);
    expect((await call(me, 'DELETE', { body: { confirm: 'correct horse 1' } })).status).toBe(200);
    expect(await currentUser()).toBeNull();
    for (const table of ['users where id', 'faces where user_id', 'members where user_id', 'sessions where user_id', 'notifications where actor_id']) {
      expect(await q(`select 1 from fc.${table} = $1`, [owner.id])).toHaveLength(0);
    }
    expect(await q('select user_id, role from fc.members where circle_id = $1', [shared.id])).toEqual([{ user_id: next.id, role: 'owner' }]);
    expect(await q('select 1 from fc.circles where id = $1', [solo.id])).toHaveLength(0);
  });
});


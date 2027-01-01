import { beforeAll, describe, expect, it } from 'vitest';
import * as circleRoute from '@/app/api/circles/[id]/route';
import * as invite from '@/app/api/circles/[id]/invite/route';
import * as member from '@/app/api/circles/[id]/members/[userId]/route';
import { getInvite, getMyCircle } from '@/lib/circles';
import { q } from '@/lib/db';
import { as, call, join, newCircle, person, type Actor } from './helpers';

let owner: Actor, admin: Actor, member1: Actor, outsider: Actor;
let circle: Awaited<ReturnType<typeof newCircle>>;
const on = (target: Actor) => ({ params: { id: circle.id, userId: target.id } });
const role = async (who: Actor) => (await getMyCircle(who.id, circle.id))?.role;

beforeAll(async () => {
  [owner, admin, member1, outsider] = [await person('owner'), await person('admin'), await person('member1'), await person('outsider')];
  circle = await newCircle(owner);
  await join(admin, circle.invite_code);
  await join(member1, circle.invite_code);
  as(owner);
  await call(member, 'PATCH', { ...on(admin), body: { role: 'admin' } });
});

describe('permissions', () => {
  const edit = { name: 'Renamed', description: '', emoji: '🎨', color: 'teal', ends_at: null };
  it('lets the owner and admins edit, nobody else', async () => {
    expect(await role(admin)).toBe('admin');
    for (const [who, status] of [[owner, 200], [admin, 200], [member1, 403], [outsider, 404]] as const) {
      as(who);
      expect((await call(circleRoute, 'PATCH', { params: { id: circle.id }, body: edit })).status).toBe(status);
    }
  });

  it('protects roles and removal', async () => {
    as(admin);
    expect((await call(member, 'DELETE', on(owner))).status).toBe(403);
    expect((await call(member, 'PATCH', { ...on(member1), body: { role: 'admin' } })).status).toBe(403);
    as(member1);
    expect((await call(member, 'DELETE', on(admin))).status).toBe(403);
    expect((await call(member, 'PATCH', { ...on(admin), body: { recognisable: false } })).status).toBe(403);
    as(owner);
    expect((await call(member, 'PATCH', { ...on(owner), body: { role: 'member' } })).status).toBe(403);
    as(admin);
    expect((await call(circleRoute, 'DELETE', { params: { id: circle.id } })).status).toBe(403);
  });
});

describe('invites', () => {
  it('show the circle but not who is in it', async () => {
    const preview = await getInvite(circle.invite_code.toUpperCase(), null);
    expect(preview).toMatchObject({ host: 'owner', members: 3, joined: false });
    expect(JSON.stringify(preview)).not.toContain('member1');
  });

  it('stop working once replaced', async () => {
    as(owner);
    const { data } = await call(invite, 'POST', { params: { id: circle.id } });
    expect((await join(outsider, circle.invite_code)).status).toBe(404);
    expect((await join(outsider, data.code)).status).toBe(200);
    expect((await join(outsider, data.code)).status).toBe(200); // joining twice is fine
    expect(await q('select 1 from fc.members where circle_id = $1 and user_id = $2', [circle.id, outsider.id])).toHaveLength(1);
  });

  it('are replaced when someone is removed, so they can’t walk back in', async () => {
    const { invite_code } = (await getMyCircle(owner.id, circle.id))!;
    as(owner);
    await call(member, 'DELETE', on(outsider));
    expect((await join(outsider, invite_code)).status).toBe(404);
  });

  it('close when the circle ends', async () => {
    const ended = await newCircle(owner);
    await q(`update fc.circles set ends_at = now() - interval '1 minute' where id = $1`, [ended.id]);
    expect((await join(member1, ended.invite_code)).status).toBe(410);
  });
});

it('passes ownership to an admin when the owner leaves', async () => {
  as(owner);
  expect((await call(member, 'DELETE', on(owner))).status).toBe(200);
  expect(await role(owner)).toBeUndefined();
  expect(await role(admin)).toBe('owner');
});

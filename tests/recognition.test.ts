import { beforeAll, describe, expect, it } from 'vitest';
import * as blocks from '@/app/api/blocks/[username]/route';
import * as member from '@/app/api/circles/[id]/members/[userId]/route';
import * as faceRoute from '@/app/api/me/face/route';
import * as scan from '@/app/api/scan/route';
import { q } from '@/lib/db';
import { as, call, face, join, newCircle, person, type Actor } from './helpers';

let ana: Actor, ben: Actor, cleo: Actor, stranger: Actor;
let circle: Awaited<ReturnType<typeof newCircle>>;

const see = async (who: Actor, ...seeds: number[]) => {
  as(who);
  const r = await call(scan, 'POST', { body: { faces: seeds.map((s) => face(s, 0.02)) } });
  return r.status === 200 ? r.data.results.map((m: { you: boolean; people: { username: string }[] }) => (m.you ? ['you'] : m.people.map((p) => p.username))) : r.status;
};
const recognisable = async (who: Actor, value: boolean, circleId = circle.id) => {
  as(who);
  await call(member, 'PATCH', { params: { id: circleId, userId: who.id }, body: { recognisable: value } });
};

beforeAll(async () => {
  ana = await person('ana', 1);
  ben = await person('ben', 2);
  cleo = await person('cleo'); // never added a face
  stranger = await person('stranger', 4);
  circle = await newCircle(ana);
  await join(ben, circle.invite_code);
  await join(cleo, circle.invite_code);
});

describe('who can be recognised', () => {
  it('names people in a shared circle, several at once', async () => {
    expect(await see(ana, 2)).toEqual([['ben']]);
    expect(await see(ana, 4, 2)).toEqual([[], ['ben']]);
  });

  it('knows your own face without telling anyone', async () => {
    expect(await see(ana, 1, 2)).toEqual([['you'], ['ben']]);
    expect(await q('select 1 from fc.recognitions where subject_id = $1 and scanner_id = $1', [ana.id])).toHaveLength(0);
  });

  it('never identifies someone outside your circles', async () => {
    expect(await see(ana, 4)).toEqual([[]]);
    expect(await see(stranger, 1, 2)).toEqual([[], []]);
  });

  it('gives the same answer for a stranger with an account and one without', async () => {
    as(ana);
    const a = await call(scan, 'POST', { body: { faces: [face(4)] } });
    const b = await call(scan, 'POST', { body: { faces: [face(999)] } });
    expect(a.data).toEqual(b.data);
  });

  it('requires your own face before you can scan', async () => {
    expect(await see(cleo, 1)).toBe(403);
  });

  it('works both ways: switching yourself off also stops you scanning there', async () => {
    await recognisable(ben, false);
    expect(await see(ana, 2)).toEqual([[]]);
    expect(await see(ben, 1)).toEqual([[]]);
    await recognisable(ben, true);
    expect(await see(ana, 2)).toEqual([['ben']]);
  });

  it('stops when the circle ends', async () => {
    await q(`update fc.circles set ends_at = now() - interval '1 minute' where id = $1`, [circle.id]);
    expect(await see(ana, 2)).toEqual([[]]);
    await q('update fc.circles set ends_at = null where id = $1', [circle.id]);
  });

  it('stops in both directions after a block, and resumes after unblocking', async () => {
    as(ben);
    await call(blocks, 'POST', { params: { username: 'ana' } });
    expect(await see(ana, 2)).toEqual([[]]);
    expect(await see(ben, 1)).toEqual([[]]);
    as(ben);
    await call(blocks, 'DELETE', { params: { username: 'ana' } });
    expect(await see(ana, 2)).toEqual([['ben']]);
  });

  it('asks instead of guessing when two people look alike', async () => {
    const twinA = await person('twin_a', 50);
    const twinB = await person('twin_b', 50);
    await join(twinA, circle.invite_code);
    await join(twinB, circle.invite_code);
    const [match] = (await see(ana, 50)) as string[][];
    expect(match!.sort()).toEqual(['twin_a', 'twin_b']);
    expect(await q('select 1 from fc.recognitions where subject_id = any($1)', [[twinA.id, twinB.id]])).toHaveLength(0);
  });

  it('tells the person once, not on every frame', async () => {
    await q('delete from fc.notifications');
    await q('delete from fc.recognitions');
    for (let i = 0; i < 3; i++) await see(ana, 2);
    const rows = await q<{ user_id: string; actor_id: string }>(`select user_id, actor_id from fc.notifications where type = 'recognised'`);
    expect(rows).toEqual([{ user_id: ben.id, actor_id: ana.id }]);
  });

  it('forgets a face the moment it is deleted', async () => {
    as(ben);
    await call(faceRoute, 'DELETE');
    expect(await see(ana, 2)).toEqual([[]]);
    expect(await q('select 1 from fc.faces where user_id = $1', [ben.id])).toHaveLength(0);
  });
});

describe('stored templates', () => {
  it('are encrypted and tied to their owner', async () => {
    const { openTemplates } = await import('@/lib/crypto');
    const [row] = await q<{ data: Uint8Array }>('select data from fc.faces where user_id = $1', [ana.id]);
    expect(openTemplates(ana.id, row!.data)).toHaveLength(3);
    expect(() => openTemplates(ben.id, row!.data)).toThrow();
    const tampered = Uint8Array.from(row!.data);
    tampered[40]! ^= 1;
    expect(() => openTemplates(ana.id, tampered)).toThrow();
  });

  it('are rejected when the captures show different people, or without consent', async () => {
    as(ben);
    expect((await call(faceRoute, 'PUT', { body: { consent: true, templates: [face(2), face(3)] } })).status).toBe(422);
    expect((await call(faceRoute, 'PUT', { body: { templates: [face(2), face(2)] } })).status).toBe(422);
  });

  it('never come back out of the API', async () => {
    as(ana);
    const r = await call(await import('@/app/api/me/export/route'), 'GET');
    expect(r.data.face).toEqual({ enrolled: true, consented_at: expect.any(String) });
    expect(JSON.stringify(r.data)).not.toMatch(/template|password_hash|scrypt/);
  });
});

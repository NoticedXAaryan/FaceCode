import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as blocks from '@/app/api/blocks/[username]/route';
import * as meRoute from '@/app/api/me/route';
import * as moments from '@/app/api/moments/route';
import * as moment from '@/app/api/moments/[id]/route';
import * as waves from '@/app/api/waves/[id]/route';
import { q } from '@/lib/db';
import { housekeeping } from '@/lib/housekeeping';
import { getCircleDays, getFriends, getMoments } from '@/lib/moments';
import { getCard, getNotifications } from '@/lib/people';
import { daysBetween, toDay, weeksInARow } from '@/lib/streak';
import { as, call, face, join, newCircle, person, type Actor } from './helpers';

let ana: Actor, ben: Actor, cleo: Actor, dot: Actor, stranger: Actor;
let circle: Awaited<ReturnType<typeof newCircle>>;
const today = toDay(Date.now());

const take = (who: Actor, people: Actor[], faces: number[] = [], over: object = {}) => {
  as(who);
  return call(moments, 'POST', { body: { circle_id: circle.id, people: people.map((p) => p.id), faces: faces.map((s) => face(s, 0.02)), day: today, caption: '', ...over } });
};
const daysWith = async (a: Actor, b: Actor) => (await getFriends(a.id)).find((f) => f.id === b.id)?.days ?? null;

beforeAll(async () => {
  ana = await person('ana', 1);
  ben = await person('ben', 2);
  cleo = await person('cleo'); // never added a face
  dot = await person('dot', 4);
  stranger = await person('stranger', 5);
  circle = await newCircle(ana);
  for (const p of [ben, cleo, dot]) await join(p, circle.invite_code);
});
beforeEach(async () => {
  await q('delete from fc.moments');
  await q('delete from fc.notifications');
});

describe('a selfie', () => {
  it('counts the day for everyone recognised in it, and tells them', async () => {
    const r = await take(ana, [ben, dot], [1, 2, 4]);
    expect(r.data).toMatchObject({ waiting: 0, counted: [{ name: 'ben', days: 1 }, { name: 'dot', days: 1 }] });
    expect(await daysWith(ana, ben)).toEqual([today]);
    expect(await daysWith(ben, dot)).toEqual([today]);
    expect((await getNotifications(ben.id)).map((n) => n.type)).toEqual(['moment']);
    expect((await getCard(ben.id, 'ana'))!.days).toEqual([today]);
  });

  it('counts a day once, however many selfies there are', async () => {
    await take(ana, [ben], [2]);
    await take(ben, [ana], [1]);
    expect(await daysWith(ana, ben)).toEqual([today]);
  });

  it('only asks people who were added by hand, and waits for their yes', async () => {
    const { data } = await take(ana, [ben, cleo], [2]);
    expect(data).toMatchObject({ waiting: 1, counted: [{ name: 'ben' }] });
    expect(await daysWith(ana, cleo)).toEqual([]);
    expect(await getNotifications(cleo.id)).toMatchObject([{ type: 'added', pending: true }]);
    as(cleo);
    expect((await call(moment, 'PUT', { params: { id: data.id } })).status).toBe(200);
    expect(await daysWith(ana, cleo)).toEqual([today]);
    expect(await getNotifications(cleo.id)).toMatchObject([{ type: 'added', pending: false }]);
  });

  it('does not take the app’s word for who was recognised', async () => {
    // Ben is claimed, but the face sent is Dot's.
    expect((await take(ana, [ben], [4])).data).toMatchObject({ waiting: 1, counted: [] });
  });

  it('refuses people outside the circle, other circles, and made-up days', async () => {
    expect((await take(ana, [stranger], [5])).status).toBe(400);
    expect((await take(ana, [ana])).status).toBe(400);
    expect((await take(stranger, [ana], [1])).status).toBe(400);
    expect((await take(ana, [ben], [2], { day: '2020-01-01' })).status).toBe(422);
    expect(await q('select 1 from fc.moments')).toHaveLength(0);
  });
});

describe('privacy', () => {
  it('shows a moment only to the people in it', async () => {
    const { data } = await take(ana, [ben], [2], { caption: 'Secret picnic' });
    expect(await getMoments(ana.id)).toMatchObject([{ caption: 'Secret picnic', mine: true, people: [{ name: 'ben', confirmed: true }] }]);
    expect(await getMoments(dot.id)).toEqual([]);
    // The circle learns that it met. Not who.
    expect(await getCircleDays(circle.id)).toEqual([today]);
    as(dot);
    expect((await call(moment, 'PUT', { params: { id: data.id } })).status).toBe(404);
    expect((await call(moment, 'DELETE', { params: { id: data.id } })).status).toBe(404);
  });

  it('lets anyone take themselves out, but only the taker delete it for all', async () => {
    const { data } = await take(ana, [ben, dot], [2, 4]);
    as(ben);
    expect((await call(moment, 'DELETE', { params: { id: data.id }, url: 'http://localhost:3000/?everyone=1' })).status).toBe(403);
    expect((await call(moment, 'DELETE', { params: { id: data.id } })).status).toBe(200);
    expect(await daysWith(ana, ben)).toEqual([]);
    expect(await daysWith(ana, dot)).toEqual([today]);
    as(dot);
    await call(moment, 'DELETE', { params: { id: data.id } });
    expect(await q('select 1 from fc.moments')).toHaveLength(0); // Nobody left to be together with.
  });

  it('hides blocked people from your history', async () => {
    await take(ana, [ben, dot], [2, 4]);
    as(ben);
    await call(blocks, 'POST', { params: { username: 'dot' } });
    expect((await getMoments(ben.id))[0]!.people.map((p) => p.name)).toEqual(['ana']);
    expect(await daysWith(dot, ben)).toBeNull();
    await call(blocks, 'DELETE', { params: { username: 'dot' } });
  });

  it('erases you from every moment when you delete your account', async () => {
    const gone = await person('gone', 9);
    await join(gone, circle.invite_code);
    await take(gone, [ana], [1]);
    await take(gone, [ana, ben], [1, 2]);
    as(gone);
    await call(meRoute, 'DELETE', { body: { confirm: 'correct horse 1' } });
    await housekeeping();
    expect((await getMoments(ana.id)).map((m) => m.people.map((p) => p.name))).toEqual([['ben']]);
  });
});

it('sends one wave a day, and only inside a shared circle', async () => {
  as(ana);
  for (let i = 0; i < 3; i++) expect((await call(waves, 'POST', { params: { id: ben.id } })).status).toBe(200);
  expect((await getNotifications(ben.id)).map((n) => n.type)).toEqual(['wave']);
  expect((await getFriends(ana.id)).find((f) => f.id === ben.id)!.waved).toBe(true);
  expect((await call(waves, 'POST', { params: { id: stranger.id } })).status).toBe(404);
});

it('counts weeks in a row', () => {
  const monday = '2027-01-04';
  expect(weeksInARow([], monday)).toBe(0);
  expect(weeksInARow(['2027-01-03'], monday)).toBe(1); // Sunday was last week, and this one isn't over.
  expect(weeksInARow(['2027-01-04', '2027-01-03', '2026-12-22'], monday)).toBe(3);
  expect(weeksInARow(['2027-01-04', '2026-12-22'], monday)).toBe(1);
  expect(weeksInARow(['2026-12-27'], monday)).toBe(0);
  expect(daysBetween('2026-12-25', '2027-01-04')).toBe(10);
});

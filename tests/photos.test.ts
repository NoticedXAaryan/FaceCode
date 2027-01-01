import { mkdtemp, readdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join as path } from 'node:path';
import { beforeAll, beforeEach, describe, expect, it } from 'vitest';
import * as blocks from '@/app/api/blocks/[username]/route';
import * as circleRoute from '@/app/api/circles/[id]/route';
import * as memberRoute from '@/app/api/circles/[id]/members/[userId]/route';
import * as faceRoute from '@/app/api/me/face/route';
import * as meRoute from '@/app/api/me/route';
import * as photosRoute from '@/app/api/photos/route';
import * as photoRoute from '@/app/api/photos/[id]/route';
import * as fileRoute from '@/app/api/photos/[id]/[size]/route';
import * as peopleRoute from '@/app/api/photos/[id]/people/[userId]/route';
import { q } from '@/lib/db';
import { housekeeping } from '@/lib/housekeeping';
import { getCircleDays, getFriends } from '@/lib/moments';
import { getNotifications } from '@/lib/people';
import { countPhotos, getPhotos, route, type Tab } from '@/lib/photos';
import { emptyTrash } from '@/lib/storage';
import { as, call, face, join, newCircle, person, type Actor } from './helpers';
import { pending } from './setup';

let ana: Actor, ben: Actor, cleo: Actor, dot: Actor, outsider: Actor, folder: string;
let circle: Awaited<ReturnType<typeof newCircle>>;
let n = 0;
const JPEG = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
type Face = number | { who: number | null; size?: number };

/** Drops a photo with these faces in it, all the way to delivered. Faces are the seeds from person(). */
async function drop(who: Actor, faces: Face[], over: object = {}, send = true) {
  as(who);
  const r = await call(photosRoute, 'POST', {
    body: {
      circle_id: circle.id, hash: (++n).toString(16).padStart(64, '0'), taken_at: '2026-12-31T21:30:00', width: 4000, height: 3000, quality: 0.5, look: '0123456789abcdef',
      faces: faces.map((f) => { const { who: seed, size = 0.1 } = typeof f === 'number' ? { who: f } : f; return { numbers: seed === null ? null : face(seed, 0.02), size, score: 0.8 }; }),
      ...over,
    },
  });
  if (r.status === 200 && send) await upload(who, r.data.id);
  return r;
}
async function upload(who: Actor, id: string) {
  as(who);
  for (const size of ['thumb', 'view']) expect((await call(fileRoute, 'PUT', { params: { id, size }, body: JPEG })).status).toBe(200);
  expect((await call(photoRoute, 'POST', { params: { id }, body: { arrived: 'view' } })).status).toBe(200);
}
const ids = async (who: Actor, tab: Tab) => (await getPhotos(who.id, { tab })).map((p) => p.id);
const open = async (who: Actor | null, id: string) => { as(who); return (await call(fileRoute, 'GET', { params: { id, size: 'view' } })).status; };
const lines = async (who: Actor) => (await getNotifications(who.id)).filter((x) => x.type === 'photos' || x.type === 'album').map((x) => [x.type, x.count]);
const daysWith = async (a: Actor, b: Actor) => (await getFriends(a.id)).find((f) => f.id === b.id)?.days ?? null;

beforeAll(async () => {
  folder = process.env.PHOTO_DIR = await mkdtemp(path(tmpdir(), 'fc-photos-'));
  ana = await person('ana', 1);
  ben = await person('ben', 2);
  cleo = await person('cleo'); // never added a face
  dot = await person('dot', 4);
  outsider = await person('outsider', 5);
  circle = await newCircle(ana);
  for (const p of [ben, cleo, dot]) await join(p, circle.invite_code);
});
beforeEach(async () => {
  await q('delete from fc.photos');
  await q('delete from fc.photo_removals');
  await q('delete from fc.photo_days');
  await q('delete from fc.notifications');
});

describe('who gets a photo', () => {
  it('sends a photo of one person to them, and to nobody else', async () => {
    const { data } = await drop(ana, [2]);
    expect(data).toMatchObject({ audience: 'people', asking: false, people: [{ name: 'ben' }] });
    expect(await ids(ben, 'you')).toEqual([data.id]);
    for (const who of [cleo, dot, outsider]) {
      for (const tab of ['you', 'everyone', 'added'] as const) expect(await ids(who, tab)).toEqual([]);
      expect(await open(who, data.id)).toBe(404);
    }
    expect([await open(ana, data.id), await open(ben, data.id), await open(null, data.id)]).toEqual([200, 200, 401]);
  });

  it('sends a group photo to everyone in it', async () => {
    const { data } = await drop(ana, [1, 2, 4]);
    for (const who of [ana, ben, dot]) expect(await ids(who, 'you')).toEqual([data.id]);
    expect(await open(cleo, data.id)).toBe(404);
  });

  it('shows a photo with nobody in it to the whole circle, but not beyond it', async () => {
    const { data } = await drop(ana, []);
    for (const who of [ana, ben, cleo, dot]) expect(await ids(who, 'everyone')).toEqual([data.id]);
    expect(await ids(ben, 'you')).toEqual([]);
    expect(await open(outsider, data.id)).toBe(404);
  });

  it('asks first when it doesn’t know everyone in it', async () => {
    for (const faces of [[2, 9], [9], [{ who: null }]] as Face[][]) {
      const { data } = await drop(ana, faces);
      expect(data).toMatchObject({ audience: 'me', asking: true });
      expect(await open(ben, data.id)).toBe(404);
    }
    expect(await countPhotos(ana.id)).toMatchObject({ asking: 3, added: 3 });
    expect(await lines(ben)).toEqual([]);
  });

  it('ignores a stranger far in the background, but not a friend there', async () => {
    expect((await drop(ana, [{ who: 2, size: 0.2 }, { who: 9, size: 0.03 }])).data).toMatchObject({ audience: 'people', asking: false });
    expect((await drop(ana, [{ who: 2, size: 0.2 }, { who: 4, size: 0.03 }])).data.people).toHaveLength(2);
  });

  it('follows the circle’s own rules', async () => {
    const rules = { photos_people: 'people', photos_unknown: 'ask', photos_empty: 'everyone' } as const;
    expect(route({ ...rules, photos_people: 'everyone' }, 2, 0)).toEqual({ audience: 'everyone', asking: false });
    expect(route({ ...rules, photos_empty: 'me' }, 0, 0)).toEqual({ audience: 'me', asking: false });
    expect(route({ ...rules, photos_unknown: 'people' }, 1, 3)).toEqual({ audience: 'people', asking: false });
    expect(route({ ...rules, photos_unknown: 'people' }, 0, 3)).toEqual({ audience: 'me', asking: true });
    const edit = (over: object) => call(circleRoute, 'PATCH', { params: { id: circle.id }, body: { name: 'Goa', description: '', emoji: '🎨', color: 'sun', ends_at: null, ...over } });
    as(ben);
    expect((await edit({ photos_people: 'everyone' })).status).toBe(403);
    as(ana);
    expect((await edit({ photos_people: 'everyone' })).status).toBe(200);
    expect((await drop(ana, [2])).data.audience).toBe('everyone');
    as(ana);
    await edit({});
    expect((await drop(ana, [2])).data.audience).toBe('people');
  });

  it('never names one person twice, and doesn’t guess', async () => {
    const { data } = await drop(ana, [2, 2]);
    expect(data).toMatchObject({ asking: true, people: [{ name: 'ben' }] });
  });

  it('works both ways: without your own face, your photos aren’t sorted and no faces are kept', async () => {
    const { data } = await drop(cleo, [2]);
    expect(data).toMatchObject({ audience: 'me', asking: true, people: [] });
    expect(await q('select data from fc.photo_faces')).toEqual([{ data: null }]);
  });

  it('leaves out anyone who switched recognition off or blocked you', async () => {
    as(ben);
    await call(memberRoute, 'PATCH', { params: { id: circle.id, userId: ben.id }, body: { recognisable: false } });
    expect((await drop(ana, [2])).data).toMatchObject({ asking: true, people: [] });
    as(ben);
    expect((await call(memberRoute, 'PATCH', { params: { id: circle.id, userId: ben.id }, body: { recognisable: true } })).data.found).toBe(1);
    as(dot);
    await call(blocks, 'POST', { params: { username: 'ana' } });
    expect((await drop(ana, [4])).data).toMatchObject({ asking: true, people: [] });
    await drop(ana, []);
    expect(await ids(dot, 'everyone')).toEqual([]);
    as(dot);
    await call(blocks, 'DELETE', { params: { username: 'ana' } });
  });

  it('refuses people outside the circle and circles that have ended', async () => {
    expect((await drop(outsider, [])).status).toBe(404);
    await q(`update fc.circles set ends_at = now() - interval '1 hour' where id = $1`, [circle.id]);
    expect((await drop(ana, [])).status).toBe(410);
    await q('update fc.circles set ends_at = null where id = $1', [circle.id]);
  });
});

describe('sending the files', () => {
  it('shows a photo to others only once its picture has arrived', async () => {
    const { data } = await drop(ana, [2], {}, false);
    expect(Object.keys(data.uploads)).toEqual(['thumb', 'view', 'original']);
    expect(await ids(ben, 'you')).toEqual([]);
    as(ana);
    expect((await call(photoRoute, 'POST', { params: { id: data.id }, body: { arrived: 'view' } })).status).toBe(409);
    expect(await lines(ben)).toEqual([]);
    await upload(ana, data.id);
    expect(await ids(ben, 'you')).toEqual([data.id]);
    expect(await lines(ben)).toEqual([['photos', 1]]);
  });

  it('only takes files from whoever added it, and only once', async () => {
    const { data } = await drop(ana, [2]);
    as(ben);
    expect((await call(fileRoute, 'PUT', { params: { id: data.id, size: 'original' }, body: JPEG })).status).toBe(404);
    as(ana);
    expect((await call(fileRoute, 'PUT', { params: { id: data.id, size: 'view' }, body: JPEG })).status).toBe(409);
    expect((await call(fileRoute, 'PUT', { params: { id: data.id, size: 'original' }, body: new TextEncoder().encode('<script>') })).status).toBe(415);
    expect((await call(fileRoute, 'PUT', { params: { id: data.id, size: 'original' }, body: JPEG })).status).toBe(200);
    expect((await call(photoRoute, 'POST', { params: { id: data.id }, body: { arrived: 'original' } })).status).toBe(200);
    expect((await getPhotos(ben.id, { tab: 'you' }))[0]!.whole).toBe(true);
  });

  it('picks up where it left off when the same photo is added again', async () => {
    const first = await drop(ana, [2], { hash: 'a'.repeat(64) });
    const again = await drop(ana, [2], { hash: 'a'.repeat(64) }, false);
    expect(again.data).toMatchObject({ id: first.data.id, again: true });
    expect(Object.keys(again.data.uploads)).toEqual(['original']);
    expect(await ids(ben, 'you')).toHaveLength(1);
  });

  it('says it once, however many photos arrive', async () => {
    for (let i = 0; i < 3; i++) await drop(ana, [2]);
    for (let i = 0; i < 2; i++) await drop(ana, []);
    expect((await lines(ben)).sort()).toEqual([['album', 2], ['photos', 3]]);
    expect(await lines(cleo)).toEqual([['album', 2]]);
    expect(await lines(ana)).toEqual([]);
  });
});

describe('changing your mind', () => {
  const audience = (who: Actor, photos: string[], to: string) => { as(who); return call(photosRoute, 'PATCH', { body: { ids: photos, audience: to } }); };

  it('lets whoever added it decide, and nobody else', async () => {
    const { data } = await drop(ana, [2, 9]);
    expect((await audience(ben, [data.id], 'everyone')).status).toBe(404);
    expect((await audience(ana, [data.id], 'people')).status).toBe(200);
    expect(await ids(ben, 'you')).toEqual([data.id]);
    expect(await lines(ben)).toEqual([['photos', 1]]);
    expect(await ids(cleo, 'everyone')).toEqual([]);
    await audience(ana, [data.id], 'everyone');
    expect(await ids(cleo, 'everyone')).toEqual([data.id]);
    await audience(ana, [data.id], 'me');
    expect([await open(ben, data.id), await open(cleo, data.id), await open(ana, data.id)]).toEqual([404, 404, 200]);
  });

  it('sends a photo to someone named by hand, without counting it as proof', async () => {
    const { data } = await drop(ana, [1]);
    const tag = (who: Actor, method: 'PUT' | 'DELETE' = 'PUT') => call(peopleRoute, method, { params: { id: data.id, userId: who.id } });
    as(ana);
    expect((await tag(cleo)).status).toBe(200);
    expect((await tag(outsider)).status).toBe(400);
    expect(await ids(cleo, 'you')).toEqual([data.id]);
    expect(await lines(cleo)).toEqual([['photos', 1]]);
    expect(await daysWith(ana, cleo)).toEqual([]);
    as(ben);
    expect((await tag(ben)).status).toBe(404);
    as(ana);
    await tag(cleo, 'DELETE');
    expect(await ids(cleo, 'you')).toEqual([]);
  });

  it('lets you say it isn’t you, for good', async () => {
    const { data } = await drop(ana, [1, 2]);
    expect(await daysWith(ana, ben)).toEqual(['2026-12-31']);
    as(ben);
    expect((await call(photoRoute, 'DELETE', { params: { id: data.id }, url: 'http://localhost:3000/?me=1' })).status).toBe(200);
    expect(await ids(ben, 'you')).toEqual([]);
    expect(await open(ben, data.id)).toBe(404);
    expect(await daysWith(ana, ben)).toEqual([]);
    as(ana);
    expect((await call(peopleRoute, 'PUT', { params: { id: data.id, userId: ben.id } })).status).toBe(409);
  });

  it('lets anyone in it take it down, and keeps it down', async () => {
    const { data } = await drop(ana, [1, 2], { hash: 'b'.repeat(64) });
    as(dot);
    expect((await call(photoRoute, 'DELETE', { params: { id: data.id } })).status).toBe(404);
    as(ben);
    expect((await call(photoRoute, 'DELETE', { params: { id: data.id } })).status).toBe(200);
    expect(await ids(ana, 'added')).toEqual([]);
    expect((await drop(ana, [1, 2], { hash: 'b'.repeat(64) })).status).toBe(409);
    // Taking your own down is only a change of mind.
    const own = await drop(ana, [], { hash: 'c'.repeat(64) });
    as(ana);
    await call(photoRoute, 'DELETE', { params: { id: own.data.id } });
    expect((await drop(ana, [], { hash: 'c'.repeat(64) })).status).toBe(200);
  });

  it('lets an admin remove what they can see, and only that', async () => {
    const shown = await drop(ben, []);
    const hidden = await drop(ben, [2, 4]);
    as(ana);
    expect((await call(photoRoute, 'DELETE', { params: { id: shown.data.id } })).status).toBe(200);
    expect((await call(photoRoute, 'DELETE', { params: { id: hidden.data.id } })).status).toBe(404);
  });
});

describe('someone who comes later', () => {
  it('finds the photos they’re in when they join', async () => {
    const both = await drop(ana, [1, 7]);
    const alone = await drop(ana, [7]);
    const other = await drop(ana, [8]);
    const late = await person('late', 7);
    const r = await join(late, circle.invite_code);
    expect(r.data.found).toBe(2);
    expect((await ids(late, 'you')).sort()).toEqual([both.data.id, alone.data.id].sort());
    expect(await lines(late)).toEqual([['photos', 2]]);
    // Everyone in them is known now, so Ana has one question left instead of three.
    expect(await countPhotos(ana.id)).toMatchObject({ asking: 1 });
    expect(await open(late, other.data.id)).toBe(404);
    expect(await daysWith(late, ana)).toEqual(['2026-12-31']);
    expect(await q('select 1 from fc.photo_faces')).toHaveLength(1);
  });

  it('finds them when they add their face, too', async () => {
    const { data } = await drop(ana, [6]);
    const eve = await person('eve');
    await join(eve, circle.invite_code);
    expect(await ids(eve, 'you')).toEqual([]);
    as(eve);
    const r = await call(faceRoute, 'PUT', { body: { consent: true, templates: [face(6, 0.02), face(6, 0.02)] } });
    expect(r.data).toEqual({ found: 1 });
    expect(await ids(eve, 'you')).toEqual([data.id]);
  });

  it('finds nothing in circles they’re not in', async () => {
    await drop(ana, [5]);
    as(outsider);
    expect((await call(faceRoute, 'PUT', { body: { consent: true, templates: [face(5, 0.02), face(5, 0.02)] } })).data).toEqual({ found: 0 });
  });
});

describe('days together', () => {
  it('counts the day two people were in one photo, and keeps it after the photo has gone', async () => {
    await drop(cleo, [2, 4]); // sorted by nobody, counts for nobody
    await drop(ana, [1, 2]);
    await drop(ana, [1, 2]);
    await drop(ana, [1, 4], { taken_at: null });
    expect([await daysWith(ana, ben), await daysWith(ben, dot), await daysWith(ana, dot)]).toEqual([['2026-12-31'], [], []]);
    expect(await getCircleDays(circle.id)).toEqual(['2026-12-31']);
    await q(`update fc.photos set created_at = now() - interval '31 days'`);
    await housekeeping();
    expect(await daysWith(ben, ana)).toEqual(['2026-12-31']);
  });

  it('treats a date that can’t be right as no date', async () => {
    for (const taken_at of ['1970-01-01T00:00:00', '2099-01-01T00:00:00', 'yesterday']) expect((await drop(ana, [1, 2], { taken_at })).status).toBe(200);
    expect(await q('select 1 from fc.photo_days')).toEqual([]);
  });
});

describe('deleting', () => {
  const files = async () => (await readdir(folder)).length;
  const settle = async () => { await Promise.all(pending.splice(0)); await emptyTrash(); };

  it('hides a photo at 30 days, then erases it and its files', async () => {
    const { data } = await drop(ana, []);
    await settle();
    expect(await files()).toBe(1);
    await q(`update fc.photos set created_at = now() - interval '30 days 1 minute'`);
    expect(await open(ben, data.id)).toBe(404);
    await housekeeping();
    await settle();
    expect(await files()).toBe(0);
  });

  it('erases the files when the photo goes with an account or a circle', async () => {
    const gone = await person('gone', 11);
    await join(gone, circle.invite_code);
    await drop(gone, []);
    const own = await newCircle(gone, { name: 'Short-lived' });
    await drop(gone, [11], { circle_id: own.id });
    as(gone);
    await call(circleRoute, 'DELETE', { params: { id: own.id } });
    await settle();
    expect(await files()).toBe(1);
    as(gone);
    expect((await call(meRoute, 'DELETE', { body: { confirm: 'correct horse 1' } })).status).toBe(200);
    await settle();
    expect(await files()).toBe(0);
  });

  it('erases a late file that lands after its photo was deleted, then forgets it', async () => {
    const { data } = await drop(ana, []);
    as(ana);
    await call(photoRoute, 'DELETE', { params: { id: data.id } });
    await settle();
    expect(await q('select 1 from fc.photo_trash where photo_id = $1', [data.id])).toHaveLength(1);
    await q(`update fc.photo_trash set created_at = now() - interval '2 hours'`);
    await emptyTrash();
    expect(await q('select 1 from fc.photo_trash')).toEqual([]);
  });
});

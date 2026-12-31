import { beforeAll, describe, expect, it } from 'vitest';
import * as blocks from '@/app/api/blocks/[username]/route';
import * as connections from '@/app/api/connections/[username]/route';
import * as me from '@/app/api/me/route';
import * as links from '@/app/api/me/links/route';
import * as notes from '@/app/api/notes/[username]/route';
import * as vcard from '@/app/api/u/[username]/vcard/route';
import { getMembers } from '@/lib/circles';
import { q } from '@/lib/db';
import { getCard, getConnections, getNotifications } from '@/lib/people';
import { as, call, join, newCircle, person, type Actor } from './helpers';

let maya: Actor, mate: Actor, friend: Actor, outsider: Actor;
const visible = async (viewer: Actor | null) => (await getCard(viewer?.id ?? null, 'maya'))?.links.map((l) => l.platform);

beforeAll(async () => {
  [maya, mate, friend, outsider] = [await person('maya'), await person('mate'), await person('friend'), await person('outsider')];
  const circle = await newCircle(maya);
  await join(mate, circle.invite_code);
  await join(friend, circle.invite_code);
  as(maya);
  await call(links, 'PUT', {
    body: {
      links: [
        { platform: 'website', value: 'maya.design', visibility: 'public' },
        { platform: 'instagram', value: '@maya.k', visibility: 'circles' },
        { platform: 'phone', value: '+91 98765 43210', visibility: 'connections' },
      ],
    },
  });
  as(friend);
  await call(connections, 'POST', { params: { username: 'maya' } });
  as(maya);
  await call(connections, 'POST', { params: { username: 'friend' } });
});

describe('cards', () => {
  it('are private by default', async () => {
    expect(await visible(null)).toBeUndefined();
    expect(await visible(outsider)).toBeUndefined();
  });

  it('show each link only to the people it is for', async () => {
    expect(await visible(mate)).toEqual(['website', 'instagram']);
    expect(await visible(friend)).toEqual(['website', 'instagram', 'phone']);
    as(maya);
    await call(me, 'PATCH', { body: { is_public: true } });
    expect(await visible(null)).toEqual(['website']);
    expect(await visible(outsider)).toEqual(['website']);
  });

  it('apply the same rules to the contact file', async () => {
    as(null);
    const anon = await call(vcard, 'GET', { params: { username: 'maya' } });
    expect(anon.data).toContain('https://maya.design');
    expect(anon.data).not.toMatch(/TEL|instagram/);
    as(friend);
    expect((await call(vcard, 'GET', { params: { username: 'maya' } })).data).toContain('TEL;TYPE=CELL:+919876543210');
  });

  it('do not open up when you send someone an unanswered request', async () => {
    as(outsider);
    expect((await call(connections, 'POST', { params: { username: 'maya' } })).data.state).toBe('outgoing');
    expect(await visible(outsider)).toEqual(['website']);
    as(maya);
    await call(me, 'PATCH', { body: { is_public: false } });
    expect(await visible(outsider)).toBeUndefined();
  });

  it('keep private people out of reach of requests and notes', async () => {
    const other = await person('other');
    as(other);
    expect((await call(connections, 'POST', { params: { username: 'maya' } })).status).toBe(404);
    expect((await call(notes, 'PUT', { params: { username: 'maya' }, body: { body: 'hi' } })).status).toBe(404);
  });
});

it('keeps notes private to their author', async () => {
  as(mate);
  await call(notes, 'PUT', { params: { username: 'maya' }, body: { body: 'Met at orientation' } });
  expect((await getCard(mate.id, 'maya'))!.note).toBe('Met at orientation');
  expect((await getCard(friend.id, 'maya'))!.note).toBe('');
  expect((await getCard(maya.id, 'maya'))!.note).toBe('');
});

it('makes blocked people disappear for each other everywhere', async () => {
  const circle = (await q<{ id: string }>('select id from fc.circles'))[0]!;
  as(maya);
  await call(blocks, 'POST', { params: { username: 'friend' } });
  for (const [a, b] of [[maya, friend], [friend, maya]] as const) {
    expect(await getCard(a.id, b.username)).toBeNull();
    expect((await getMembers(a.id, circle.id)).map((m) => m.username)).not.toContain(b.username);
    expect(await getConnections(a.id)).toHaveLength(a === maya ? 1 : 0); // outsider's request remains
    expect((await getNotifications(a.id)).map((n) => n.username)).not.toContain(b.username);
  }
});

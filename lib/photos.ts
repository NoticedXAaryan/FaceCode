import 'server-only';
import { randomUUID } from 'node:crypto';
import type { z } from 'zod';
import { getMyCircle, type PhotoRules } from './circles';
import type { Color } from './constants';
import { MAX_PHOTOS } from './constants';
import { openTemplates, sealTemplates } from './crypto';
import { q, tx, type Query } from './db';
import { photosEnabled } from './env';
import { assign } from './face-match';
import { KEEP } from './housekeeping';
import { HttpError } from './http';
import { NOT_BLOCKED, type Person } from './people';
import { findable } from './recognise';
import { MAX_BYTES, readUrl, sizeOf, writeUrl, type Size } from './storage';
import type { photo } from './validation';

export type Audience = 'people' | 'everyone' | 'me';
const LIVE = `p.created_at > now() - interval '${KEEP.photoDays} days'`;
const IN_IT = (who: string) => `exists (select 1 from fc.photo_people t where t.photo_id = p.id and t.user_id = ${who} and not t.denied)`;

/**
 * The single place that decides who may see a photo `p`:
 * whoever added it, whoever it was sent to for being in it, and the circle if it was sent to everyone.
 */
const VISIBLE = (me: string) => `p.ready_at is not null and ${LIVE} and ${NOT_BLOCKED(me, 'p.uploader_id')} and (
  p.uploader_id = ${me}
  or (p.audience <> 'me' and ${IN_IT(me)})
  or (p.audience = 'everyone' and exists (select 1 from fc.members m where m.circle_id = p.circle_id and m.user_id = ${me})))`;

/** Somebody far behind the people being photographed doesn't make it a photo of them. */
const BYSTANDER = 0.35;

/** Applies a circle's rules to one photo. */
export function route(rules: PhotoRules, known: number, unknown: number): { audience: Audience; asking: boolean } {
  if (unknown && (rules.photos_unknown === 'ask' || !known)) return { audience: 'me', asking: true };
  if (known) return { audience: rules.photos_people, asking: false };
  return { audience: rules.photos_empty, asking: false };
}

export type Added = { id: string; audience: Audience; asking: boolean; people: { id: string; name: string }[]; /** Already here, from an earlier try. */ again: boolean; uploads: Partial<Record<Size, string>> };

/** Takes in a photo's details, works out who is in it and who gets it, and says where to send the files. */
export async function addPhoto(userId: string, { circle_id: circleId, faces, ...p }: z.output<typeof photo>): Promise<Added> {
  if (!photosEnabled()) throw new HttpError(503, 'Photo sharing isn’t set up on this site yet.');
  const circle = await getMyCircle(userId, circleId);
  if (!circle) throw new HttpError(404, 'You’re not in that circle any more.');
  if (circle.ended) throw new HttpError(410, 'This circle has ended, so it can’t take new photos.');
  const [removed] = await q('select 1 from fc.photo_removals where circle_id = $1 and hash = $2', [circleId, p.hash]);
  if (removed) throw new HttpError(409, 'Someone in this photo took it down, so it can’t be added again.');

  const [count] = await q<{ n: number }>('select count(*)::int as n from fc.photos where circle_id = $1', [circleId]);
  const people = await findable(userId, circleId);
  const who = assign(faces.map((f) => f.numbers), people);
  const biggest = Math.max(0, ...faces.map((f) => f.size));
  const unknown = faces.filter((f, i) => !who[i] && f.size >= biggest * BYSTANDER);
  const known = faces.flatMap((f, i) => (who[i] ? [{ id: who[i], score: f.score }] : []));
  const { audience, asking } = route(circle, known.length, unknown.length);

  const id = await tx(async (run) => {
    const [row] = await run<{ id: string }>(
      `insert into fc.photos (circle_id, uploader_id, hash, audience, asking, taken_at, width, height, quality, look)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) on conflict (circle_id, uploader_id, hash) do nothing returning id`,
      [circleId, userId, p.hash, audience, asking, p.taken_at, p.width, p.height, p.quality, p.look],
    );
    if (!row) return null;
    if (count!.n >= MAX_PHOTOS) throw new HttpError(409, `A circle can hold ${MAX_PHOTOS} photos at a time. Older ones make room as they expire.`);
    for (const k of known) await run('insert into fc.photo_people (photo_id, user_id, score) values ($1, $2, $3)', [row.id, k.id, k.score]);
    for (const f of unknown) {
      const face = randomUUID();
      // Kept only if it can be of use: the same both-ways rule that decided who could be matched.
      const data = f.numbers && people.length ? sealTemplates(face, [f.numbers]) : null;
      await run('insert into fc.photo_faces (id, photo_id, data, score) values ($1, $2, $3, $4)', [face, row.id, data, f.score]);
    }
    return row.id;
  });
  const [now] = await q<{ id: string; audience: Audience; asking: boolean; ready: boolean; whole: boolean; people: Added['people'] }>(
    `select p.id, p.audience, p.asking, p.ready_at is not null as ready, p.original_bytes is not null as whole,
       (select coalesce(json_agg(json_build_object('id', u.id, 'name', u.name)), '[]') from fc.photo_people t join fc.users u on u.id = t.user_id
        where t.photo_id = p.id and not t.denied) as people
     from fc.photos p where p.circle_id = $1 and p.uploader_id = $2 and p.hash = $3`,
    [circleId, userId, p.hash],
  );
  if (!now) throw new HttpError(409, 'That photo was just deleted.');
  const uploads: Added['uploads'] = {};
  if (!now.ready) Object.assign(uploads, { thumb: writeUrl(now.id, 'thumb'), view: writeUrl(now.id, 'view') });
  if (!now.whole) uploads.original = writeUrl(now.id, 'original');
  return { id: now.id, audience: now.audience, asking: now.asking, people: now.people, again: !id && now.ready, uploads };
}

/** The address to send one file to. They last an hour, and a big batch can take longer. */
export async function uploadAddress(userId: string, photoId: string, size: Size): Promise<string> {
  const [mine] = await q<{ ready: boolean; whole: boolean }>(
    'select ready_at is not null as ready, original_bytes is not null as whole from fc.photos where id = $1 and uploader_id = $2', [photoId, userId]);
  if (!mine) throw new HttpError(404, 'That photo isn’t there any more.');
  // What people have been shown can't be swapped for something else.
  if (size === 'original' ? mine.whole : mine.ready) throw new HttpError(409, 'That photo has already arrived.');
  return writeUrl(photoId, size);
}

/** A file has landed. Once the small ones are here, the photo goes out. */
export async function arrived(userId: string, photoId: string, what: 'view' | 'original') {
  await uploadAddress(userId, photoId, what);
  const sizes: Size[] = what === 'view' ? ['thumb', 'view'] : ['original'];
  const bytes = await Promise.all(sizes.map((s) => sizeOf(photoId, s)));
  if (bytes.some((b) => !b)) throw new HttpError(409, 'That photo didn’t arrive. Try again.');
  if (bytes.some((b, i) => b! > MAX_BYTES[sizes[i]!])) {
    if (what === 'view') await q('delete from fc.photos where id = $1', [photoId]);
    throw new HttpError(413, 'That photo is too large.');
  }
  await tx(async (run) => {
    if (what === 'original') return void (await run('update fc.photos set original_bytes = $2 where id = $1', [photoId, bytes[0]]));
    const done = await run('update fc.photos set ready_at = now() where id = $1 and ready_at is null returning 1', [photoId]);
    if (done.length) await deliver(run, photoId);
  });
}

/** Tells people about a photo they can now see, and counts the day for those recognised in it together. `to` limits it to one person. */
async function deliver(run: Query, photoId: string, to: string | null = null) {
  await run(
    `insert into fc.notifications (user_id, actor_id, circle_id, type)
     select m.user_id, p.uploader_id, p.circle_id, case when t.user_id is null then 'album' else 'photos' end
     from fc.photos p join fc.members m on m.circle_id = p.circle_id and m.user_id <> p.uploader_id
     left join fc.photo_people t on t.photo_id = p.id and t.user_id = m.user_id and not t.denied
     where p.id = $1 and p.ready_at is not null and ($2::uuid is null or m.user_id = $2)
       and (p.audience = 'everyone' or (p.audience = 'people' and t.user_id is not null)) and ${NOT_BLOCKED('m.user_id', 'p.uploader_id')}
     on conflict (user_id, actor_id, circle_id, type) where read_at is null and type in ('photos', 'album')
     do update set count = fc.notifications.count + 1, created_at = now()`,
    [photoId, to],
  );
  // Only faces we matched ourselves count. A name added by hand is a way to send a photo, not proof.
  await run(
    `insert into fc.photo_days (a, b, day, circle_id)
     select x.user_id, y.user_id, p.taken_at::date, p.circle_id from fc.photos p
     join fc.photo_people x on x.photo_id = p.id and not x.denied and not x.by_hand
     join fc.photo_people y on y.photo_id = p.id and not y.denied and not y.by_hand and y.user_id > x.user_id
     where p.id = $1 and p.ready_at is not null and p.taken_at is not null
     on conflict do nothing`,
    [photoId],
  );
}

/** The person who added a photo decides who gets it. */
export async function setAudience(userId: string, ids: string[], audience: Audience) {
  await tx(async (run) => {
    const changed = await run<{ id: string; was: Audience }>(
      `update fc.photos p set audience = $3, asking = false
       from (select id, audience as was from fc.photos where id = any($2::uuid[]) and uploader_id = $1 for update) old
       where p.id = old.id returning p.id, old.was`,
      [userId, ids, audience],
    );
    if (!changed.length) throw new HttpError(404, 'Those photos aren’t there any more.');
    // Someone who could already see it doesn't need telling again.
    for (const p of changed) if (p.was === 'me' && audience !== 'me') await deliver(run, p.id);
  });
}

/** Adds someone the camera missed, or takes back a name. Only for whoever added the photo. */
export async function tag(userId: string, photoId: string, who: string, on: boolean) {
  const [p] = await q<{ audience: Audience; member: boolean; denied: boolean }>(
    `select p.audience, exists (select 1 from fc.members m where m.circle_id = p.circle_id and m.user_id = $3 and ${NOT_BLOCKED('$1', '$3')}) as member,
       exists (select 1 from fc.photo_people t where t.photo_id = p.id and t.user_id = $3 and t.denied) as denied
     from fc.photos p where p.id = $2 and p.uploader_id = $1`,
    [userId, photoId, who],
  );
  if (!p) throw new HttpError(404, 'That photo isn’t there any more.');
  await tx(async (run) => {
    if (!on) {
      await run('delete from fc.photo_people where photo_id = $1 and user_id = $2 and not denied', [photoId, who]);
      return uncount(run, photoId, who);
    }
    if (!p.member) throw new HttpError(400, 'They’re not in this circle.');
    if (p.denied) throw new HttpError(409, 'They said they’re not in this one.');
    const fresh = await run('insert into fc.photo_people (photo_id, user_id, by_hand, score) values ($1, $2, true, 0.5) on conflict do nothing returning 1', [photoId, who]);
    if (fresh.length && p.audience === 'people' && who !== userId) await deliver(run, photoId, who);
  });
}

/** Days that rested on this photo alone stop counting for them. */
const uncount = (run: Query, photoId: string, who: string) =>
  run(
    `delete from fc.photo_days d using fc.photos p
     where p.id = $1 and d.day = p.taken_at::date and $2::uuid in (d.a, d.b)
       and exists (select 1 from fc.photo_people o where o.photo_id = p.id and o.user_id in (d.a, d.b) and o.user_id <> $2)
       and not exists (select 1 from fc.photos s
         join fc.photo_people x on x.photo_id = s.id and x.user_id = d.a and not x.denied and not x.by_hand
         join fc.photo_people y on y.photo_id = s.id and y.user_id = d.b and not y.denied and not y.by_hand
         where s.taken_at::date = d.day and s.id <> p.id)`,
    [photoId, who],
  );

/** "That's not me." It leaves their photos, and they're never matched to it again. */
export async function notMe(userId: string, photoId: string) {
  await tx(async (run) => {
    const done = await run('update fc.photo_people set denied = true where photo_id = $1 and user_id = $2 and not denied returning 1', [photoId, userId]);
    if (!done.length) throw new HttpError(404, 'You’re not in that photo any more.');
    await uncount(run, photoId, userId);
  });
}

/** Deletes a photo for everyone: whoever added it, anyone in it, or an admin who can see it. */
export async function takeDown(userId: string, photoId: string) {
  await tx(async (run) => {
    const [p] = await run<{ mine: boolean }>(
      `select p.uploader_id = $1 as mine from fc.photos p where p.id = $2 and (p.uploader_id = $1 or (${VISIBLE('$1')} and (${IN_IT('$1')}
         or exists (select 1 from fc.members a where a.circle_id = p.circle_id and a.user_id = $1 and a.role <> 'member')))) for update of p`,
      [userId, photoId],
    );
    if (!p) throw new HttpError(404, 'Only the person who added it, someone in it, or an admin can take it down.');
    if (!p.mine) await run('insert into fc.photo_removals (circle_id, hash) select circle_id, hash from fc.photos where id = $1 on conflict do nothing', [photoId]);
    await run('delete from fc.photos where id = $1', [photoId]);
  });
}

/**
 * Looks for someone among the faces nobody has claimed yet. Runs when they join,
 * add their face, or switch recognition on. Returns how many of them they can see now.
 */
export async function findMe(userId: string, circleId: string | null = null): Promise<number> {
  const [mine] = await q<{ data: Uint8Array }>('select data from fc.faces where user_id = $1', [userId]);
  if (!mine) return 0;
  const rows = await q<{ id: string; photo_id: string; data: Uint8Array; score: number }>(
    `select f.id, f.photo_id, f.data, f.score from fc.photo_faces f join fc.photos p on p.id = f.photo_id
     join fc.circles c on c.id = p.circle_id and (c.ends_at is null or c.ends_at > now())
     join fc.members me on me.circle_id = p.circle_id and me.user_id = $1 and me.recognisable
     join fc.members up on up.circle_id = p.circle_id and up.user_id = p.uploader_id and up.recognisable
     join fc.faces theirs on theirs.user_id = p.uploader_id
     where f.data is not null and ($2::uuid is null or p.circle_id = $2) and ${LIVE} and (p.uploader_id = $1 or ${NOT_BLOCKED('$1', 'p.uploader_id')})
       and not exists (select 1 from fc.photo_people t where t.photo_id = p.id and t.user_id = $1)
     order by p.created_at desc limit 5000`,
    [userId, circleId],
  );
  const me = [{ id: userId, templates: openTemplates(userId, mine.data) }];
  const photos = Map.groupBy(rows, (r) => r.photo_id);
  let found = 0;
  for (const [photoId, faces] of photos) {
    const numbers = faces.map((f) => {
      try { return openTemplates(f.id, f.data)[0]!; } catch { return null; }
    });
    const face = faces[assign(numbers, me).indexOf(userId)];
    if (!face) continue;
    await tx(async (run) => {
      const [p] = await run<{ asking: boolean; audience: Audience; mine: boolean; left: number } & PhotoRules>(
        `select p.asking, p.audience, p.uploader_id = $3 as mine, c.photos_people, c.photos_unknown, c.photos_empty,
           (select count(*)::int from fc.photo_faces x where x.photo_id = p.id and x.id <> $2) as left
         from fc.photos p join fc.circles c on c.id = p.circle_id where p.id = $1 for update of p`,
        [photoId, face.id, userId],
      );
      if (!p) return;
      const fresh = await run('insert into fc.photo_people (photo_id, user_id, score) values ($1, $2, $3) on conflict do nothing returning 1', [photoId, userId, face.score]);
      if (!fresh.length) return;
      await run('delete from fc.photo_faces where id = $1', [face.id]);
      if (p.mine) found++;
      if (p.asking) {
        const next = route(p, 1, p.left);
        if (next.asking) return; // Somebody else in it is still unknown, so it isn't theirs to see yet.
        if (!p.mine) found++;
        // Now everyone in it is known, so the circle's rules can answer for whoever added it.
        await run('update fc.photos set audience = $2, asking = false where id = $1', [photoId, next.audience]);
        await deliver(run, photoId);
      } else {
        if (!p.mine && p.audience !== 'me') found++;
        await deliver(run, photoId, userId);
      }
    });
  }
  return found;
}

export type PhotoPerson = { id: string; name: string; username: string; color: Color; avatar_id: string | null; by_hand: boolean };
export type Photo = {
  id: string;
  circle_id: string;
  circle: string;
  thumb: string;
  width: number;
  height: number;
  /** As the camera wrote it: YYYY-MM-DDTHH:MM:SS, no time zone. */
  taken_at: string | null;
  days_left: number;
  by: Pick<Person, 'id' | 'name' | 'username'>;
  mine: boolean;
  in_it: boolean;
  removable: boolean;
  audience: Audience;
  asking: boolean;
  unknown: number;
  whole: boolean;
  people: PhotoPerson[];
  quality: number;
  look: string;
  /** How good the viewer looks in it, and the worst of everyone in it. Null when nobody is. */
  my_score: number | null;
  low_score: number | null;
};
export type Tab = 'you' | 'everyone' | 'added';
const TAB: Record<Tab, string> = {
  you: IN_IT('$1') + ` and (p.audience <> 'me' or p.uploader_id = $1)`,
  everyone: `p.audience = 'everyone'`,
  added: 'p.uploader_id = $1',
};

export async function getPhotos(userId: string, { tab, circleId = null, limit = 600 }: { tab: Tab; circleId?: string | null; limit?: number }): Promise<Photo[]> {
  const rows = await q<Omit<Photo, 'thumb'>>(
    `select p.id, p.circle_id, c.name as circle, p.width, p.height, to_char(p.taken_at, 'YYYY-MM-DD"T"HH24:MI:SS') as taken_at,
       ceil(extract(epoch from p.created_at + interval '${KEEP.photoDays} days' - now()) / 86400)::int as days_left,
       json_build_object('id', b.id, 'name', b.name, 'username', b.username) as by, p.uploader_id = $1 as mine, ${IN_IT('$1')} as in_it,
       (p.uploader_id = $1 or ${IN_IT('$1')} or exists (select 1 from fc.members a where a.circle_id = p.circle_id and a.user_id = $1 and a.role <> 'member')) as removable,
       p.audience, p.asking and p.uploader_id = $1 as asking, p.original_bytes is not null as whole, p.quality, p.look,
       case when p.uploader_id = $1 then (select count(*)::int from fc.photo_faces f where f.photo_id = p.id) else 0 end as unknown,
       (select coalesce(json_agg(json_build_object('id', u.id, 'name', u.name, 'username', u.username, 'color', u.color, 'avatar_id', u.avatar_id, 'by_hand', t.by_hand)
          order by u.id <> $1, lower(u.name)), '[]')
        from fc.photo_people t join fc.users u on u.id = t.user_id where t.photo_id = p.id and not t.denied and (u.id = $1 or ${NOT_BLOCKED('$1', 'u.id')})) as people,
       (select t.score from fc.photo_people t where t.photo_id = p.id and t.user_id = $1 and not t.denied) as my_score,
       (select min(t.score) from fc.photo_people t where t.photo_id = p.id and not t.denied) as low_score
     from fc.photos p join fc.circles c on c.id = p.circle_id join fc.users b on b.id = p.uploader_id
     where ${VISIBLE('$1')} and ${TAB[tab]} and ($2::uuid is null or p.circle_id = $2)
     order by p.asking and p.uploader_id = $1 desc, coalesce(p.taken_at, p.created_at::timestamp) desc, p.id limit $3`,
    [userId, circleId, limit],
  );
  return rows.map((r) => ({ ...r, thumb: readUrl(r.id, 'thumb') }));
}

export type PhotoCounts = Record<Tab, number> & { asking: number };
export const countPhotos = async (userId: string, circleId: string | null = null): Promise<PhotoCounts> =>
  (
    await q<PhotoCounts>(
      `select count(*) filter (where ${TAB.you})::int as you, count(*) filter (where ${TAB.everyone})::int as everyone,
         count(*) filter (where ${TAB.added})::int as added, count(*) filter (where p.asking and p.uploader_id = $1)::int as asking
       from fc.photos p where ${VISIBLE('$1')} and ($2::uuid is null or p.circle_id = $2)`,
      [userId, circleId],
    )
  )[0]!;

/** Whether someone may open a photo right now. */
export const canSee = async (userId: string, photoId: string) =>
  (await q(`select 1 from fc.photos p where p.id = $2 and ${VISIBLE('$1')}`, [userId, photoId])).length > 0;

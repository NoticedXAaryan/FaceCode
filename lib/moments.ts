import 'server-only';
import { HttpError } from './http';
import { q, tx } from './db';
import { NOT_BLOCKED, notify, PERSON, type Person } from './people';
import { recognise } from './recognise';

export type MomentPerson = Pick<Person, 'id' | 'name' | 'username' | 'color' | 'avatar_id'> & { confirmed: boolean };
export type Moment = {
  id: string;
  day: string;
  caption: string;
  circle: string | null;
  circle_id: string | null;
  mine: boolean;
  confirmed: boolean;
  people: MomentPerson[];
};

/**
 * Saves a moment. The server matches the faces itself: whoever it recognises
 * counts straight away, anyone else on the list is asked first.
 */
export async function createMoment(
  userId: string,
  { circleId, faces, people, day, caption }: { circleId: string; faces: number[][]; people: string[]; day: string; caption: string },
): Promise<{ id: string; waiting: number; counted: { name: string; days: number }[] }> {
  const wanted = [...new Set(people)].filter((id) => id !== userId);
  const members = await q<{ id: string }>(
    `select m.user_id as id from fc.members m
     join fc.members me on me.circle_id = m.circle_id and me.user_id = $1
     join fc.circles c on c.id = m.circle_id and (c.ends_at is null or c.ends_at > now())
     where m.circle_id = $2 and m.user_id = any($3::uuid[]) and ${NOT_BLOCKED('$1', 'm.user_id')}`,
    [userId, circleId, wanted],
  );
  if (!wanted.length || members.length !== wanted.length) throw new HttpError(400, 'Everyone in it has to be in this circle.');

  const seen = new Set((faces.length ? await recognise(userId, faces, { tell: false }) : []).flatMap((r) => r.people.map((p) => p.id)));
  const waiting = wanted.filter((id) => !seen.has(id));
  const id = await tx(async (run) => {
    const [moment] = await run<{ id: string }>(
      'insert into fc.moments (circle_id, taken_by, day, caption) values ($1, $2, $3, $4) returning id',
      [circleId, userId, day, caption],
    );
    await run(
      `insert into fc.moment_people (moment_id, user_id, confirmed_at)
       select $1, id, case when id = any($3::uuid[]) then null else now() end from unnest($2::uuid[]) as id`,
      [moment!.id, [userId, ...wanted], waiting],
    );
    // This says more than the "recognised you" the live camera just sent, so it takes its place.
    await run(
      `delete from fc.notifications where actor_id = $1 and user_id = any($2::uuid[]) and type = 'recognised'
         and read_at is null and created_at > now() - interval '1 hour'`,
      [userId, wanted],
    );
    return moment!.id;
  });
  await Promise.all(wanted.map((who) => notify(who, seen.has(who) ? 'moment' : 'added', userId, circleId, id)));
  const counted = (await getFriends(userId)).filter((f) => seen.has(f.id) && wanted.includes(f.id)).map((f) => ({ name: f.name, days: f.days.length }));
  return { id, waiting: waiting.length, counted: counted.sort((a, b) => b.days - a.days) };
}

/** "I was there." */
export async function confirmMoment(userId: string, momentId: string) {
  const done = await q(
    'update fc.moment_people set confirmed_at = coalesce(confirmed_at, now()) where moment_id = $1 and user_id = $2 returning 1',
    [momentId, userId],
  );
  if (!done.length) throw new HttpError(404, 'That moment isn’t there any more.');
}

/** Takes you out of a moment. If that leaves nobody to have been together with, it goes. Whoever took it can delete it for everyone. */
export async function leaveMoment(userId: string, momentId: string, everyone: boolean) {
  await tx(async (run) => {
    const [moment] = await run<{ taken_by: string | null }>(
      `select m.taken_by from fc.moments m join fc.moment_people p on p.moment_id = m.id and p.user_id = $2 where m.id = $1 for update of m`,
      [momentId, userId],
    );
    if (!moment) throw new HttpError(404, 'That moment isn’t there any more.');
    if (everyone && moment.taken_by !== userId) throw new HttpError(403, 'Only the person who took it can delete it for everyone.');
    if (everyone) return void (await run('delete from fc.moments where id = $1', [momentId]));
    await run('delete from fc.moment_people where moment_id = $1 and user_id = $2', [momentId, userId]);
    await run('delete from fc.notifications where moment_id = $1 and user_id = $2', [momentId, userId]);
    await run('delete from fc.moments m where id = $1 and (select count(*) from fc.moment_people where moment_id = m.id) < 2', [momentId]);
  });
}

/** Moments you were in. There is no way to ask for anybody else's. */
export const getMoments = (userId: string, { circleId = null, limit = 60 }: { circleId?: string | null; limit?: number } = {}) =>
  q<Moment>(
    `select m.id, m.day::text as day, m.caption, c.name as circle, c.id as circle_id, coalesce(m.taken_by = $1, false) as mine,
       me.confirmed_at is not null as confirmed,
       (select coalesce(json_agg(json_build_object('id', u.id, 'name', u.name, 'username', u.username, 'color', u.color,
                 'avatar_id', u.avatar_id, 'confirmed', p.confirmed_at is not null) order by p.confirmed_at is null, lower(u.name)), '[]')
        from fc.moment_people p join fc.users u on u.id = p.user_id
        where p.moment_id = m.id and p.user_id <> $1 and ${NOT_BLOCKED('$1', 'u.id')}) as people
     from fc.moment_people me join fc.moments m on m.id = me.moment_id left join fc.circles c on c.id = m.circle_id
     where me.user_id = $1 and ($2::uuid is null or m.circle_id = $2)
     order by me.confirmed_at is not null, m.day desc, m.created_at desc limit $3`,
    [userId, circleId, limit],
  );

/** Days a circle got together. Everyone in it may see this, because it says nothing about who was there. */
export const getCircleDays = async (circleId: string) =>
  (
    await q<{ day: string }>(
      `select m.day::text as day from fc.moments m where m.circle_id = $1 and m.day > current_date - 400
         and (select count(*) from fc.moment_people p where p.moment_id = m.id and p.confirmed_at is not null) > 1
       union select day::text from fc.photo_days where circle_id = $1 and day > current_date - 400
       order by day desc`,
      [circleId],
    )
  ).map((r) => r.day);

export type Friend = Person & { days: string[]; waved: boolean };
/** Everyone you share a live circle with, and the days you were together, from selfies and from photos. A day counts once. */
export const getFriends = (userId: string) =>
  q<Friend>(
    `with together as (
       select user_id, array_agg(distinct day::text order by day::text desc) as days from (
         select p.user_id, m.day from fc.moment_people me
         join fc.moments m on m.id = me.moment_id
         join fc.moment_people p on p.moment_id = m.id and p.user_id <> me.user_id and p.confirmed_at is not null
         where me.user_id = $1 and me.confirmed_at is not null
         union all select case when a = $1 then b else a end, day from fc.photo_days where $1 in (a, b)) d
       group by user_id)
     select ${PERSON}, coalesce(t.days, '{}') as days,
       exists (select 1 from fc.notifications n where n.type = 'wave' and n.actor_id = $1 and n.user_id = u.id and n.created_at > now() - interval '20 hours') as waved
     from fc.users u left join together t on t.user_id = u.id
     where u.id <> $1 and u.username is not null and ${NOT_BLOCKED('$1', 'u.id')}
       and exists (select 1 from fc.members a join fc.members b using (circle_id) join fc.circles c on c.id = a.circle_id
                   where a.user_id = $1 and b.user_id = u.id and (c.ends_at is null or c.ends_at > now()))
     order by lower(u.name)`,
    [userId],
  );

/** "Miss you." Only to people you share a circle with, and once a day each. */
export async function wave(userId: string, toId: string) {
  const [friend] = (await getFriends(userId)).filter((f) => f.id === toId);
  if (!friend) throw new HttpError(404, 'You don’t share a circle any more.');
  if (!friend.waved) await notify(toId, 'wave', userId);
}

export type Companion = Person & { circles: string[] };
/** People you can put in a moment, and which of your live circles they're in. */
export const getCompanions = (userId: string) =>
  q<Companion>(
    `select ${PERSON}, array_agg(c.id::text) as circles
     from fc.members me
     join fc.circles c on c.id = me.circle_id and (c.ends_at is null or c.ends_at > now())
     join fc.members m on m.circle_id = c.id and m.user_id <> me.user_id
     join fc.users u on u.id = m.user_id
     where me.user_id = $1 and u.username is not null and ${NOT_BLOCKED('$1', 'u.id')}
     group by u.id order by lower(u.name)`,
    [userId],
  );

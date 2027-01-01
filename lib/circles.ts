import 'server-only';
import type { Color } from './constants';
import { q, type Query } from './db';
import { KEEP } from './housekeeping';
import { NOT_BLOCKED, PERSON, type Person } from './people';

export type Role = 'owner' | 'admin' | 'member';
/** Where new photos go by default. See lib/photos.ts. */
export type PhotoRules = { photos_people: 'people' | 'everyone'; photos_unknown: 'ask' | 'people'; photos_empty: 'everyone' | 'me' };
export type Circle = {
  id: string;
  name: string;
  description: string;
  emoji: string;
  color: Color;
  ends_at: Date | null;
  ended: boolean;
  members: number;
} & PhotoRules;
export type MyCircle = Circle & { role: Role; recognisable: boolean; invite_code: string; faces: (Pick<Person, 'name' | 'color' | 'avatar_id'>)[] };
export type Member = Person & { role: Role; scannable: boolean };

const CIRCLE = `c.id, c.name, c.description, c.emoji, c.color, c.ends_at, c.photos_people, c.photos_unknown, c.photos_empty,
  coalesce(c.ends_at <= now(), false) as ended,
  (select count(*)::int from fc.members x where x.circle_id = c.id) as members`;

const mine = (where: string) => `
  select ${CIRCLE}, c.invite_code, m.role, m.recognisable,
    (select coalesce(json_agg(p), '[]') from (
       select u.name, u.color, u.avatar_id from fc.members y join fc.users u on u.id = y.user_id
       where y.circle_id = c.id and ${NOT_BLOCKED('$1', 'u.id')}
       order by u.avatar_id is null, y.joined_at limit 5) p) as faces
  from fc.members m join fc.circles c on c.id = m.circle_id where m.user_id = $1 ${where}`;

export const getMyCircles = (userId: string) =>
  q<MyCircle>(`${mine('')} order by coalesce(c.ends_at <= now(), false), m.joined_at desc`, [userId]);

export const getMyCircle = async (userId: string, circleId: string): Promise<MyCircle | null> =>
  /^[0-9a-f-]{36}$/i.test(circleId) ? ((await q<MyCircle>(mine('and c.id = $2'), [userId, circleId]))[0] ?? null) : null;

/** People you blocked, or who blocked you, are left out in both directions. */
export const getMembers = (userId: string, circleId: string) =>
  q<Member>(
    `select ${PERSON}, m.role, m.recognisable and f.user_id is not null as scannable
     from fc.members m join fc.users u on u.id = m.user_id left join fc.faces f on f.user_id = u.id
     where m.circle_id = $2 and ${NOT_BLOCKED('$1', 'u.id')}
     order by lower(u.name)`,
    [userId, circleId],
  );

/** What someone holding an invite may see before joining: no member list. */
export const getInvite = async (code: string, userId: string | null) =>
  (
    await q<Circle & { host: string | null; joined: boolean; photos: number }>(
      `select ${CIRCLE},
         (select u.name from fc.members o join fc.users u on u.id = o.user_id where o.circle_id = c.id and o.role = 'owner') as host,
         exists (select 1 from fc.members m where m.circle_id = c.id and m.user_id = $2) as joined,
         (select count(*)::int from fc.photos p where p.circle_id = c.id and p.ready_at is not null and (p.audience <> 'me' or p.asking) and p.created_at > now() - interval '${KEEP.photoDays} days') as photos
       from fc.circles c where c.invite_code = $1`,
      [code.toLowerCase(), userId],
    )
  )[0] ?? null;

/**
 * Removes someone from a circle. If they owned it, the longest-standing admin
 * (or else member) takes over, and an empty circle is deleted.
 */
export async function removeMember(run: Query, circleId: string, userId: string) {
  // Lock first: two people leaving at once must not both skip the handover.
  await run('select 1 from fc.circles where id = $1 for update', [circleId]);
  const [gone] = await run<{ role: Role }>(
    'delete from fc.members where circle_id = $1 and user_id = $2 returning role',
    [circleId, userId],
  );
  if (gone?.role !== 'owner') return;
  const [heir] = await run(
    `update fc.members set role = 'owner' where circle_id = $1 and user_id = (
       select user_id from fc.members where circle_id = $1 order by role = 'admin' desc, joined_at limit 1)
     returning user_id`,
    [circleId],
  );
  if (!heir) await run('delete from fc.circles where id = $1', [circleId]);
}

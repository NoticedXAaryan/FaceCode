import 'server-only';
import type { Color, Visibility } from './constants';
import { q } from './db';

export type Person = {
  id: string;
  username: string;
  name: string;
  headline: string;
  color: Color;
  avatar_id: string | null;
};
export type CardLink = { platform: string; value: string; visibility: Visibility };
export type CircleRef = { id: string; name: string; emoji: string };
/** 'incoming' = they asked you; 'outgoing' = you asked them. */
export type ConnectionState = 'self' | 'none' | 'incoming' | 'outgoing' | 'connected';
export type Card = Person & {
  bio: string;
  links: CardLink[];
  circles: CircleRef[];
  connection: ConnectionState;
  note: string;
  /** Days you two were in a moment together. */
  days: string[];
};

export const PERSON = 'u.id, u.username, u.name, u.headline, u.color, u.avatar_id';
export const NOT_BLOCKED = (me: string, them: string) =>
  `not exists (select 1 from fc.blocks b where (b.blocker_id = ${me} and b.blocked_id = ${them})
                                            or (b.blocker_id = ${them} and b.blocked_id = ${me}))`;

/**
 * The single place that decides what one person may see of another.
 * Returns null when the card is off limits, which looks the same as "no such person".
 */
export async function getCard(viewerId: string | null, username: string): Promise<Card | null> {
  const [u] = await q<Person & { bio: string; is_public: boolean }>(
    `select ${PERSON}, u.bio, u.is_public from fc.users u where u.username = $1`,
    [username.toLowerCase()],
  );
  if (!u) return null;

  const [circles, [link], [block], [note], links, days] = await Promise.all([
    q<CircleRef>(
      `select c.id, c.name, c.emoji from fc.members me
       join fc.members m on m.circle_id = me.circle_id and m.user_id = $2
       join fc.circles c on c.id = me.circle_id
       where me.user_id = $1 order by m.joined_at`,
      [viewerId, u.id],
    ),
    q<{ requester_id: string; accepted: boolean }>(
      `select requester_id, accepted_at is not null as accepted from fc.connections
       where (requester_id = $1 and addressee_id = $2) or (requester_id = $2 and addressee_id = $1)`,
      [viewerId, u.id],
    ),
    q(`select 1 where not ${NOT_BLOCKED('$1::uuid', '$2::uuid')}`, [viewerId, u.id]),
    q<{ body: string }>('select body from fc.notes where owner_id = $1 and subject_id = $2', [viewerId, u.id]),
    q<CardLink>('select platform, value, visibility from fc.links where user_id = $1 order by position', [u.id]),
    q<{ day: string }>(
      `select distinct m.day::text as day from fc.moments m
       join fc.moment_people a on a.moment_id = m.id and a.user_id = $1 and a.confirmed_at is not null
       join fc.moment_people b on b.moment_id = m.id and b.user_id = $2 and b.confirmed_at is not null
       union select day::text from fc.photo_days where a = least($1::uuid, $2::uuid) and b = greatest($1::uuid, $2::uuid)
       order by day desc`,
      [viewerId, u.id],
    ),
  ]);
  if (block) return null;

  const self = viewerId === u.id;
  const connection: ConnectionState = self
    ? 'self'
    : !link
      ? 'none'
      : link.accepted
        ? 'connected'
        : link.requester_id === viewerId
          ? 'outgoing'
          : 'incoming';
  const inCircle = circles.length > 0;
  if (!self && !u.is_public && !inCircle && connection !== 'connected' && connection !== 'incoming') return null;

  const allowed: Visibility[] = ['public'];
  if (self || connection === 'connected') allowed.push('circles', 'connections');
  else if (inCircle) allowed.push('circles');

  const { is_public: _, ...person } = u;
  return {
    ...person,
    circles: self ? [] : circles,
    connection,
    note: note?.body ?? '',
    days: self ? [] : days.map((d) => d.day),
    links: links.filter((l) => allowed.includes(l.visibility)),
  };
}

export type Notification = {
  id: string;
  type: 'recognised' | 'request' | 'accepted' | 'joined' | 'moment' | 'added' | 'wave' | 'photos' | 'album';
  /** How many photos, for 'photos' and 'album'. */
  count: number;
  created_at: Date;
  unread: boolean;
  circle: string | null;
  circle_id: string | null;
  pending: boolean;
  moment_id: string | null;
  day: string | null;
} & Pick<Person, 'username' | 'name' | 'color' | 'avatar_id'>;

export const getNotifications = (userId: string) =>
  q<Notification>(
    `select n.id, n.type, n.count, n.created_at, n.read_at is null as unread, c.name as circle, c.id as circle_id,
            u.username, u.name, u.color, u.avatar_id,
            n.moment_id, m.day::text as day,
            (n.type = 'request' and exists (select 1 from fc.connections x
              where x.requester_id = u.id and x.addressee_id = $1 and x.accepted_at is null))
            or (n.type = 'added' and exists (select 1 from fc.moment_people p
              where p.moment_id = n.moment_id and p.user_id = $1 and p.confirmed_at is null)) as pending
     from fc.notifications n join fc.users u on u.id = n.actor_id left join fc.circles c on c.id = n.circle_id
     left join fc.moments m on m.id = n.moment_id
     where n.user_id = $1 and u.username is not null and ${NOT_BLOCKED('$1', 'u.id')}
     order by n.created_at desc limit 100`,
    [userId],
  );

export const unreadCount = async (userId: string) =>
  (
    await q<{ n: number }>(
      `select count(*)::int as n from fc.notifications n
       where n.user_id = $1 and n.read_at is null and ${NOT_BLOCKED('$1', 'n.actor_id')}`,
      [userId],
    )
  )[0]!.n;

export const notify = (userId: string, type: Notification['type'], actorId: string, circleId: string | null = null, momentId: string | null = null) =>
  q('insert into fc.notifications (user_id, type, actor_id, circle_id, moment_id) values ($1, $2, $3, $4, $5)', [userId, type, actorId, circleId, momentId]);

export type Connection = Person & { state: ConnectionState; note: string };
export const getConnections = (userId: string) =>
  q<Connection>(
    `select ${PERSON}, coalesce(n.body, '') as note,
       case when c.accepted_at is not null then 'connected' when c.requester_id = $1 then 'outgoing' else 'incoming' end as state
     from fc.connections c
     join fc.users u on u.id = case when c.requester_id = $1 then c.addressee_id else c.requester_id end
     left join fc.notes n on n.owner_id = $1 and n.subject_id = u.id
     where $1 in (c.requester_id, c.addressee_id) and ${NOT_BLOCKED('$1', 'u.id')}
     order by lower(u.name)`,
    [userId],
  );

export type Recent = Person & { last_at: Date; circle: string | null };
/** People you recognised lately and can still see. */
export const getRecents = (userId: string) =>
  q<Recent>(
    `select ${PERSON}, r.last_at, c.name as circle from fc.recognitions r
     join fc.users u on u.id = r.subject_id left join fc.circles c on c.id = r.circle_id
     where r.scanner_id = $1 and ${NOT_BLOCKED('$1', 'u.id')}
       and (u.is_public
         or exists (select 1 from fc.members a join fc.members b using (circle_id) where a.user_id = $1 and b.user_id = u.id)
         or exists (select 1 from fc.connections x where x.accepted_at is not null
                    and ((x.requester_id = $1 and x.addressee_id = u.id) or (x.requester_id = u.id and x.addressee_id = $1))))
     order by r.last_at desc limit 12`,
    [userId],
  );

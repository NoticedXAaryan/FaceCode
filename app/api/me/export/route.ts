import { q } from '@/lib/db';
import { getMoments } from '@/lib/moments';
import { rateLimit, userRoute } from '@/lib/http';
import { getPhotos } from '@/lib/photos';

export const GET = userRoute(async ({ user }) => {
  await rateLimit(`export:${user.id}`, 10, 3600);
  const all = <T,>(text: string) => q<T>(text, [user.id]);
  const [links, circles, connections, notes, recognised, recognisedBy, blocked, face, moments, added, ofYou, photoDays] = await Promise.all([
    all('select platform, value, visibility from fc.links where user_id = $1 order by position'),
    all('select c.name, m.role, m.recognisable, m.joined_at from fc.members m join fc.circles c on c.id = m.circle_id where m.user_id = $1'),
    all(`select u.username, u.name, c.created_at, c.accepted_at from fc.connections c
         join fc.users u on u.id = case when c.requester_id = $1 then c.addressee_id else c.requester_id end
         where $1 in (c.requester_id, c.addressee_id)`),
    all('select u.username, n.body, n.updated_at from fc.notes n join fc.users u on u.id = n.subject_id where n.owner_id = $1'),
    all('select u.username, r.last_at from fc.recognitions r join fc.users u on u.id = r.subject_id where r.scanner_id = $1'),
    all('select u.username, r.last_at from fc.recognitions r join fc.users u on u.id = r.scanner_id where r.subject_id = $1'),
    all('select u.username, b.created_at from fc.blocks b join fc.users u on u.id = b.blocked_id where b.blocker_id = $1'),
    all<{ consented_at: Date }>('select consented_at from fc.faces where user_id = $1'),
    getMoments(user.id, { limit: 100_000 }),
    getPhotos(user.id, { tab: 'added', limit: 100_000 }),
    getPhotos(user.id, { tab: 'you', limit: 100_000 }),
    all(`select d.day::text as day, u.username, c.name as circle from fc.photo_days d join fc.users u on u.id = case when d.a = $1 then d.b else d.a end
         left join fc.circles c on c.id = d.circle_id where $1 in (d.a, d.b) order by d.day desc`),
  ]);
  const { id: _id, avatar_id, has_face: _face, ...account } = user;
  const list = (photos: typeof added) => photos.map((p) => ({ photo: `/api/photos/${p.id}/original`, circle: p.circle, taken_at: p.taken_at, added_by: p.by.username, people: p.people.map((x) => x.name), deleted_in_days: p.days_left }));
  const body = {
    exported_at: new Date(),
    account: { ...account, photo: avatar_id ? `/api/avatars/${avatar_id}` : null },
    face: face[0] ? { enrolled: true, consented_at: face[0].consented_at } : { enrolled: false },
    links, circles, connections, notes,
    moments: moments.map((m) => ({ day: m.day, caption: m.caption, circle: m.circle, with: m.people.map((p) => p.name) })),
    photos_you_added: list(added), photos_of_you: list(ofYou), days_together_from_photos: photoDays,
    people_you_recognised: recognised,
    people_who_recognised_you: recognisedBy,
    blocked,
  };
  return new Response(JSON.stringify(body, null, 2), {
    headers: {
      'Content-Type': 'application/json',
      'Content-Disposition': 'attachment; filename="facecode-data.json"',
      'Cache-Control': 'no-store',
    },
  });
});

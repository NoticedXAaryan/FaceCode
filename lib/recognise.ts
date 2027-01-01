import 'server-only';
import { openTemplates } from './crypto';
import { q } from './db';
import { identify } from './face-match';
import { NOT_BLOCKED, PERSON, type CircleRef, type Person } from './people';

export type Recognised = Person & { circles: CircleRef[] };
/** `you` is set when the face is the scanner's own. */
export type Result = { you: boolean; people: Recognised[] };

/**
 * Compares faces only with the scanner and with people who share a live circle
 * with them, where BOTH have recognition switched on. Everyone else is never even
 * loaded, so "no match" says nothing about who they are or whether they use FaceCode.
 */
export async function recognise(scannerId: string, faces: number[][], { tell = true } = {}): Promise<Result[]> {
  const candidates = await q<Recognised & { data: Uint8Array }>(
    `select ${PERSON}, f.data, json_agg(json_build_object('id', c.id, 'name', c.name, 'emoji', c.emoji) order by m.joined_at) as circles
     from fc.members me
     join fc.faces mine on mine.user_id = me.user_id
     join fc.circles c on c.id = me.circle_id and (c.ends_at is null or c.ends_at > now())
     join fc.members m on m.circle_id = c.id and m.user_id <> me.user_id and m.recognisable
     join fc.users u on u.id = m.user_id
     join fc.faces f on f.user_id = u.id
     where me.user_id = $1 and me.recognisable and ${NOT_BLOCKED('$1', 'u.id')}
     group by u.id, f.data`,
    [scannerId],
  );
  const own = await q<{ id: string; data: Uint8Array }>('select user_id as id, data from fc.faces where user_id = $1', [scannerId]);
  const people = [...own, ...candidates].flatMap((c) => {
    try {
      return [{ id: c.id, templates: openTemplates(c.id, c.data) }];
    } catch (error) {
      console.error(`Face of ${c.id} skipped:`, error); // One bad row must not stop everyone else's scans.
      return [];
    }
  });
  const byId = new Map(candidates.map(({ data: _, ...person }) => [person.id, person]));
  const results = faces.map((face): Result => {
    const ids = identify(face, people);
    return { you: ids[0] === scannerId, people: ids[0] === scannerId ? [] : ids.filter((id) => id !== scannerId).map((id) => byId.get(id)!) };
  });
  if (!tell) return results;

  // Only certain matches are logged, and the person is told at most once an hour per scanner.
  const certain = new Map(results.filter((r) => r.people.length === 1).map((r) => [r.people[0]!.id, r.people[0]!]));
  for (const person of certain.values()) {
    const fresh = await q(
      `insert into fc.recognitions as r (scanner_id, subject_id, circle_id) values ($1, $2, $3)
       on conflict (scanner_id, subject_id) do update set last_at = now(), circle_id = excluded.circle_id
         where r.last_at < now() - interval '1 hour'
       returning 1`,
      [scannerId, person.id, person.circles[0]!.id],
    );
    if (fresh.length) {
      await q(`insert into fc.notifications (user_id, type, actor_id, circle_id) values ($1, 'recognised', $2, $3)`, [
        person.id,
        scannerId,
        person.circles[0]!.id,
      ]);
    }
  }
  return results;
}

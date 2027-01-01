import { z } from 'zod';
import { MAX_CIRCLES, MAX_MEMBERS } from '@/lib/constants';
import { tx } from '@/lib/db';
import { HttpError, parse, rateLimit, userRoute } from '@/lib/http';
import { findMe } from '@/lib/photos';

export const POST = userRoute(async ({ req, user }) => {
  if (!user.username) throw new HttpError(403, 'Finish your card first.');
  await rateLimit(`join:${user.id}`, 30, 600);
  const { code, recognisable } = await parse(
    req,
    z.object({ code: z.string().max(40).toLowerCase(), recognisable: z.boolean().default(true) }),
  );
  const joined = await tx(async (q) => {
    // Locking the circle keeps the member limit honest when many people join at once.
    const [circle] = await q<{ id: string; ended: boolean; members: number; mine: number }>(
      `select c.id, coalesce(c.ends_at <= now(), false) as ended,
         (select count(*)::int from fc.members where circle_id = c.id) as members,
         (select count(*)::int from fc.members where user_id = $2) as mine
       from fc.circles c where c.invite_code = $1 for update of c`,
      [code, user.id],
    );
    if (!circle) throw new HttpError(404, 'That invite doesn’t work any more. Ask for a new one.');
    const already = await q('select 1 from fc.members where circle_id = $1 and user_id = $2', [circle.id, user.id]);
    if (already.length) return { id: circle.id };
    if (circle.ended) throw new HttpError(410, 'This circle has ended.');
    if (circle.members >= MAX_MEMBERS) throw new HttpError(409, 'This circle is full.');
    if (circle.mine >= MAX_CIRCLES) throw new HttpError(409, `You can be in up to ${MAX_CIRCLES} circles. Leave one first.`);
    await q('insert into fc.members (circle_id, user_id, recognisable) values ($1, $2, $3)', [circle.id, user.id, recognisable]);
    await q(
      `insert into fc.notifications (user_id, type, actor_id, circle_id)
       select user_id, 'joined', $2, $1 from fc.members where circle_id = $1 and role in ('owner', 'admin')
       and not exists (select 1 from fc.notifications n where n.user_id = fc.members.user_id and n.type = 'joined' and n.actor_id = $2 and n.circle_id = $1)`,
      [circle.id, user.id],
    );
    return { id: circle.id };
  });
  return { ...joined, found: recognisable ? await findMe(user.id, joined.id) : 0 };
});

import { MAX_CIRCLES } from '@/lib/constants';
import { inviteCode } from '@/lib/crypto';
import { tx } from '@/lib/db';
import { HttpError, parse, rateLimit, userRoute } from '@/lib/http';
import { circle } from '@/lib/validation';

export const POST = userRoute(async ({ req, user }) => {
  if (!user.username) throw new HttpError(403, 'Finish your card first.');
  await rateLimit(`circle:${user.id}`, 20, 3600);
  const body = await parse(req, circle);
  if (body.ends_at && Date.parse(body.ends_at) <= Date.now()) throw new HttpError(422, 'Pick an end date in the future.', 'ends_at');
  return tx(async (q) => {
    const [count] = await q<{ n: number }>('select count(*)::int as n from fc.members where user_id = $1', [user.id]);
    if (count!.n >= MAX_CIRCLES) throw new HttpError(409, `You can be in up to ${MAX_CIRCLES} circles. Leave one first.`);
    const [row] = await q<{ id: string }>(
      `insert into fc.circles (name, description, emoji, color, ends_at, invite_code, photos_people, photos_unknown, photos_empty)
       values ($1, $2, $3, $4, $5, $6, $7, $8, $9) returning id`,
      [body.name, body.description, body.emoji, body.color, body.ends_at, inviteCode(), body.photos_people, body.photos_unknown, body.photos_empty],
    );
    await q(`insert into fc.members (circle_id, user_id, role) values ($1, $2, 'owner')`, [row!.id, user.id]);
    return { id: row!.id };
  });
});

import { sealTemplates } from '@/lib/crypto';
import { q } from '@/lib/db';
import { distance, SAME_PERSON_DISTANCE } from '@/lib/face-match';
import { HttpError, parse, rateLimit, userRoute } from '@/lib/http';
import { findMe } from '@/lib/photos';
import { enrolment } from '@/lib/validation';

export const PUT = userRoute(async ({ req, user }) => {
  await rateLimit(`enrol:${user.id}`, 20, 3600);
  const { templates } = await parse(req, enrolment);
  if (templates.some((t) => distance(t, templates[0]!) > SAME_PERSON_DISTANCE)) {
    throw new HttpError(422, 'Those captures didn’t look like one person. Try again with only you in view.');
  }
  await q(
    `insert into fc.faces (user_id, data) values ($1, $2)
     on conflict (user_id) do update set data = excluded.data, consented_at = now()`,
    [user.id, sealTemplates(user.id, templates)],
  );
  return { found: await findMe(user.id) };
});

export const DELETE = userRoute(async ({ user }) => {
  await q('delete from fc.faces where user_id = $1', [user.id]);
});

import { q } from '@/lib/db';
import { HttpError, parse, userRoute } from '@/lib/http';
import { getCard } from '@/lib/people';
import { note } from '@/lib/validation';

/** Private to whoever writes it. */
export const PUT = userRoute<{ username: string }>(async ({ req, params, user }) => {
  const { body } = await parse(req, note);
  const card = await getCard(user.id, params.username);
  if (!card || card.connection === 'self') throw new HttpError(404, 'We can’t find that person.');
  if (!body) {
    await q('delete from fc.notes where owner_id = $1 and subject_id = $2', [user.id, card.id]);
    return;
  }
  await q(
    `insert into fc.notes (owner_id, subject_id, body) values ($1, $2, $3)
     on conflict (owner_id, subject_id) do update set body = excluded.body, updated_at = now()`,
    [user.id, card.id, body],
  );
});

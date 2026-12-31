import { q, tx } from '@/lib/db';
import { HttpError, rateLimit, userRoute } from '@/lib/http';
import { getCard, notify } from '@/lib/people';

type Params = { username: string };

/** Sends a request, or accepts the one they already sent. */
export const POST = userRoute<Params>(async ({ params, user }) => {
  if (!user.username) throw new HttpError(403, 'Finish your card first.');
  await rateLimit(`connect:${user.id}`, 60, 3600);
  const card = await getCard(user.id, params.username);
  if (!card || card.connection === 'self') throw new HttpError(404, 'We can’t find that person.');
  if (card.connection === 'connected' || card.connection === 'outgoing') return { state: card.connection };
  const accepted = await q(
    `update fc.connections set accepted_at = now()
     where requester_id = $1 and addressee_id = $2 and accepted_at is null returning 1`,
    [card.id, user.id],
  );
  if (accepted.length) {
    await notify(card.id, 'accepted', user.id);
    return { state: 'connected' };
  }
  const sent = await q(
    'insert into fc.connections (requester_id, addressee_id) values ($1, $2) on conflict do nothing returning 1',
    [user.id, card.id],
  );
  if (!sent.length) {
    // They asked at the same moment: both want it, so accept.
    const both = await q(
      'update fc.connections set accepted_at = now() where requester_id = $1 and addressee_id = $2 and accepted_at is null returning 1',
      [card.id, user.id],
    );
    if (both.length) await notify(card.id, 'accepted', user.id);
    return { state: both.length ? 'connected' : 'outgoing' };
  }
  await notify(card.id, 'request', user.id);
  return { state: 'outgoing' };
});

/** Cancels, declines or removes, depending on where things stand. The other person isn't told. */
export const DELETE = userRoute<Params>(async ({ params, user }) => {
  await tx(async (run) => {
    const [other] = await run<{ id: string }>('select id from fc.users where username = $1', [params.username.toLowerCase()]);
    if (!other) return;
    await run(
      `delete from fc.connections where (requester_id = $1 and addressee_id = $2) or (requester_id = $2 and addressee_id = $1)`,
      [user.id, other.id],
    );
    await run(
      `delete from fc.notifications where type = 'request' and ((user_id = $1 and actor_id = $2) or (user_id = $2 and actor_id = $1))`,
      [user.id, other.id],
    );
  });
});

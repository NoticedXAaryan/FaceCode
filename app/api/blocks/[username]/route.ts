import { q, tx } from '@/lib/db';
import { HttpError, userRoute } from '@/lib/http';

type Params = { username: string };

async function find(username: string, meId: string) {
  const [other] = await q<{ id: string }>('select id from fc.users where username = $1 and id <> $2', [username.toLowerCase(), meId]);
  if (!other) throw new HttpError(404, 'We can’t find that person.');
  return other.id;
}

export const POST = userRoute<Params>(async ({ params, user }) => {
  const other = await find(params.username, user.id);
  await tx(async (run) => {
    await run('insert into fc.blocks (blocker_id, blocked_id) values ($1, $2) on conflict do nothing', [user.id, other]);
    await run('delete from fc.connections where (requester_id = $1 and addressee_id = $2) or (requester_id = $2 and addressee_id = $1)', [user.id, other]);
    await run('delete from fc.notifications where (user_id = $1 and actor_id = $2) or (user_id = $2 and actor_id = $1)', [user.id, other]);
    await run('delete from fc.recognitions where (scanner_id = $1 and subject_id = $2) or (scanner_id = $2 and subject_id = $1)', [user.id, other]);
  });
});

export const DELETE = userRoute<Params>(async ({ params, user }) => {
  await q('delete from fc.blocks where blocker_id = $1 and blocked_id = $2', [user.id, await find(params.username, user.id)]);
});

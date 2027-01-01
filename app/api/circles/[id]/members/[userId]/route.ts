import { z } from 'zod';
import { getMyCircle, removeMember, type Role } from '@/lib/circles';
import { after } from 'next/server';
import { inviteCode } from '@/lib/crypto';
import { q, tx } from '@/lib/db';
import { HttpError, parse, userRoute, uuid } from '@/lib/http';
import { findMe } from '@/lib/photos';
import { emptyTrash } from '@/lib/storage';

type Params = { id: string; userId: string };

async function load(meId: string, params: Params) {
  const circle = await getMyCircle(meId, params.id);
  if (!circle) throw new HttpError(404, 'Not found.');
  const [target] = await q<{ role: Role }>('select role from fc.members where circle_id = $1 and user_id = $2', [
    circle.id,
    uuid(params.userId),
  ]);
  if (!target) throw new HttpError(404, 'They’re not in this circle any more.');
  return { circle, target };
}

/** You control your own recognition. The owner controls who is an admin. */
export const PATCH = userRoute<Params>(async ({ req, params, user }) => {
  const { circle, target } = await load(user.id, params);
  const body = await parse(req, z.union([z.object({ recognisable: z.boolean() }), z.object({ role: z.enum(['admin', 'member']) })]));
  if ('recognisable' in body) {
    if (params.userId !== user.id) throw new HttpError(403, 'Only they can change that.');
    await q('update fc.members set recognisable = $3 where circle_id = $1 and user_id = $2', [circle.id, user.id, body.recognisable]);
    return { found: body.recognisable ? await findMe(user.id, circle.id) : 0 };
  }
  if (circle.role !== 'owner' || target.role === 'owner') throw new HttpError(403, 'Only the owner can choose admins.');
  await q('update fc.members set role = $3 where circle_id = $1 and user_id = $2', [circle.id, params.userId, body.role]);
});

/** Leave, or remove someone else. */
export const DELETE = userRoute<Params>(async ({ params, user }) => {
  const { circle, target } = await load(user.id, params);
  const leaving = params.userId === user.id;
  const outranks = circle.role === 'owner' || (circle.role === 'admin' && target.role === 'member');
  if (!leaving && !outranks) throw new HttpError(403, 'You can’t remove this person.');
  await tx(async (run) => {
    await removeMember(run, circle.id, params.userId);
    // Otherwise a removed person could walk straight back in with the old link.
    if (!leaving) await run('update fc.circles set invite_code = $2 where id = $1', [circle.id, inviteCode()]);
  });
  after(() => emptyTrash()); // The last one out takes the circle, and its photos, with them.
});

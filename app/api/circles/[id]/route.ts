import { after } from 'next/server';
import { getMyCircle } from '@/lib/circles';
import { q } from '@/lib/db';
import { HttpError, parse, userRoute } from '@/lib/http';
import { emptyTrash } from '@/lib/storage';
import { circle as schema } from '@/lib/validation';

type Params = { id: string };

export const PATCH = userRoute<Params>(async ({ req, params, user }) => {
  const circle = await getMyCircle(user.id, params.id);
  if (!circle) throw new HttpError(404, 'Not found.');
  if (circle.role === 'member') throw new HttpError(403, 'Only the owner and admins can edit this circle.');
  const body = await parse(req, schema);
  await q('update fc.circles set name = $2, description = $3, emoji = $4, color = $5, ends_at = $6, photos_people = $7, photos_unknown = $8, photos_empty = $9 where id = $1', [
    circle.id, body.name, body.description, body.emoji, body.color, body.ends_at, body.photos_people, body.photos_unknown, body.photos_empty,
  ]);
});

export const DELETE = userRoute<Params>(async ({ params, user }) => {
  const circle = await getMyCircle(user.id, params.id);
  if (!circle) throw new HttpError(404, 'Not found.');
  if (circle.role !== 'owner') throw new HttpError(403, 'Only the owner can delete this circle.');
  await q('delete from fc.circles where id = $1', [circle.id]);
  after(() => emptyTrash());
});

import { randomUUID } from 'node:crypto';
import { tx } from '@/lib/db';
import { HttpError, rateLimit, userRoute } from '@/lib/http';

const LIMIT = 300_000;

/** The app sends a 512px square it has already redrawn, which also strips location and other metadata. */
function sniff(b: Buffer): string | null {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export const PUT = userRoute(async ({ req, user }) => {
  await rateLimit(`avatar:${user.id}`, 30, 3600);
  if (Number(req.headers.get('content-length') ?? 0) > LIMIT) throw new HttpError(413, 'That photo is too large.');
  const data = Buffer.from(await req.arrayBuffer());
  if (data.length > LIMIT) throw new HttpError(413, 'That photo is too large.');
  const mime = sniff(data);
  if (!mime) throw new HttpError(415, 'Use a JPEG or WebP photo.');
  // A new id for every photo: the old URL stops working and caches never go stale.
  const id = randomUUID();
  await tx(async (q) => {
    await q('update fc.users set avatar_id = $2 where id = $1', [user.id, id]);
    await q('delete from fc.avatars where user_id = $1', [user.id]);
    await q('insert into fc.avatars (id, user_id, mime, data) values ($1, $2, $3, $4)', [id, user.id, mime, data]);
  });
  return { avatar_id: id };
});

export const DELETE = userRoute(async ({ user }) => {
  await tx(async (q) => {
    await q('update fc.users set avatar_id = null where id = $1', [user.id]);
    await q('delete from fc.avatars where user_id = $1', [user.id]);
  });
});

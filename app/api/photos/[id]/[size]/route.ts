import { storageSettings } from '@/lib/env';
import { HttpError, userRoute, uuid } from '@/lib/http';
import { canSee, uploadAddress } from '@/lib/photos';
import { MAX_BYTES, readLocal, readUrl, SIZES, writeLocal, type Size } from '@/lib/storage';

type Params = { id: string; size: string };
const size = (value: string): Size => {
  if (!SIZES.includes(value as Size)) throw new HttpError(404, 'Not found.');
  return value as Size;
};

/** Checks that you may see it every time. Then sends the file, or you to it. */
export const GET = userRoute<Params>(async ({ params, user }) => {
  const id = uuid(params.id);
  const which = size(params.size);
  if (!(await canSee(user.id, id))) throw new HttpError(404, 'Not found.');
  if (storageSettings()?.kind === 'bucket') return new Response(null, { status: 302, headers: { Location: readUrl(id, which), 'Cache-Control': 'no-store' } });
  const data = await readLocal(id, which);
  if (!data) throw new HttpError(404, 'Not found.');
  return new Response(new Uint8Array(data), { headers: { 'Content-Type': 'image/jpeg', 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=3600' } });
});

/** Only used when photos are kept in a folder. With a bucket, browsers send files straight there. */
export const PUT = userRoute<Params>(async ({ req, params, user }) => {
  const id = uuid(params.id);
  const which = size(params.size);
  if (storageSettings()?.kind !== 'folder') throw new HttpError(404, 'Not found.');
  await uploadAddress(user.id, id, which);
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BYTES[which]) throw new HttpError(413, 'That photo is too large.');
  const data = Buffer.from(await req.arrayBuffer());
  if (data.length > MAX_BYTES[which]) throw new HttpError(413, 'That photo is too large.');
  if (!data.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) throw new HttpError(415, 'Only JPEG photos can be sent.');
  await writeLocal(id, which, data);
});

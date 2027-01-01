import { after } from 'next/server';
import { z } from 'zod';
import { parse, rateLimit, userRoute, uuid } from '@/lib/http';
import { arrived, notMe, takeDown, uploadAddress } from '@/lib/photos';
import { emptyTrash, SIZES } from '@/lib/storage';

type Params = { id: string };

/** A fresh address to send a file to, or word that it has landed. */
export const POST = userRoute<Params>(async ({ req, params, user }) => {
  await rateLimit(`upload:${user.id}`, 6000, 3600);
  const id = uuid(params.id);
  const body = await parse(req, z.union([z.object({ arrived: z.enum(['view', 'original']) }), z.object({ send: z.enum(SIZES) })]));
  if ('send' in body) return { url: await uploadAddress(user.id, id, body.send) };
  await arrived(user.id, id, body.arrived);
});

/** Deletes it for everyone, or with ?me=1 says you're not in it. */
export const DELETE = userRoute<Params>(async ({ req, params, user }) => {
  const id = uuid(params.id);
  if (req.nextUrl.searchParams.get('me') === '1') return notMe(user.id, id);
  await takeDown(user.id, id);
  after(() => emptyTrash());
});

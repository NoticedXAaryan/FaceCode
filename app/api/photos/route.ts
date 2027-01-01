import { HttpError, parse, rateLimit, userRoute } from '@/lib/http';
import { addPhoto, setAudience } from '@/lib/photos';
import { audience, photo } from '@/lib/validation';

/** Announces a photo. The files follow, straight to storage. */
export const POST = userRoute(async ({ req, user }) => {
  if (!user.username) throw new HttpError(403, 'Finish your card first.');
  await rateLimit(`photo:${user.id}`, 1500, 3600);
  return addPhoto(user.id, await parse(req, photo));
});

/** Changes who gets some of your photos. */
export const PATCH = userRoute(async ({ req, user }) => {
  await rateLimit(`audience:${user.id}`, 300, 3600);
  const body = await parse(req, audience);
  await setAudience(user.id, body.ids, body.audience);
});

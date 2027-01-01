import { HttpError, parse, rateLimit, userRoute } from '@/lib/http';
import { recognise } from '@/lib/recognise';
import { scan } from '@/lib/validation';

export const POST = userRoute(async ({ req, user }) => {
  if (!user.username) throw new HttpError(403, 'Finish your card first.');
  if (!user.has_face) throw new HttpError(403, 'Add your own face first. You can only recognise people who can recognise you.');
  await rateLimit(`scan:${user.id}`, 30, 300);
  const { faces } = await parse(req, scan);
  return { results: await recognise(user.id, faces) };
});

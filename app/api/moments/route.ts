import { HttpError, parse, rateLimit, userRoute } from '@/lib/http';
import { createMoment } from '@/lib/moments';
import { moment } from '@/lib/validation';

export const POST = userRoute(async ({ req, user }) => {
  if (!user.username) throw new HttpError(403, 'Finish your card first.');
  await rateLimit(`moment:${user.id}`, 30, 3600);
  const { circle_id, faces, ...rest } = await parse(req, moment);
  return createMoment(user.id, { ...rest, circleId: circle_id, faces: user.has_face ? faces : [] });
});

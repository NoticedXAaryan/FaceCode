import { rateLimit, userRoute, uuid } from '@/lib/http';
import { tag } from '@/lib/photos';

type Params = { id: string; userId: string };

/** Names someone in your photo by hand. */
export const PUT = userRoute<Params>(async ({ params, user }) => {
  await rateLimit(`tag:${user.id}`, 600, 3600);
  await tag(user.id, uuid(params.id), uuid(params.userId), true);
});
export const DELETE = userRoute<Params>(({ params, user }) => tag(user.id, uuid(params.id), uuid(params.userId), false));

import { rateLimit, uuid, userRoute } from '@/lib/http';
import { wave } from '@/lib/moments';

export const POST = userRoute<{ id: string }>(async ({ params, user }) => {
  await rateLimit(`wave:${user.id}`, 60, 3600);
  await wave(user.id, uuid(params.id));
});

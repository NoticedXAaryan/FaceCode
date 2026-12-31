import { endOtherSessions } from '@/lib/auth';
import { userRoute } from '@/lib/http';

export const DELETE = userRoute(async ({ user }) => {
  await endOtherSessions(user.id);
});

import { q } from '@/lib/db';
import { userRoute } from '@/lib/http';
import { unreadCount } from '@/lib/people';

export const GET = userRoute(async ({ user }) => ({ unread: await unreadCount(user.id) }));

export const POST = userRoute(async ({ user }) => {
  await q('update fc.notifications set read_at = now() where user_id = $1 and read_at is null', [user.id]);
});

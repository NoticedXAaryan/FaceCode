import { q } from '@/lib/db';
import { userRoute } from '@/lib/http';
import { unreadCount } from '@/lib/people';

export const GET = userRoute(async ({ user }) => ({ unread: await unreadCount(user.id) }));

/** Marks everything read, and clears out what's older than 90 days. */
export const POST = userRoute(async ({ user }) => {
  await q('update fc.notifications set read_at = now() where user_id = $1 and read_at is null', [user.id]);
  await q(`delete from fc.notifications where user_id = $1 and created_at < now() - interval '90 days'`, [user.id]);
});

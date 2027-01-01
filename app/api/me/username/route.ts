import { q } from '@/lib/db';
import { rateLimit, userRoute } from '@/lib/http';
import { username } from '@/lib/validation';

export const GET = userRoute(async ({ req, user }) => {
  await rateLimit(`username:${user.id}`, 120, 600);
  const wanted = username.safeParse(req.nextUrl.searchParams.get('u') ?? '');
  if (!wanted.success) return { available: false, reason: wanted.error.issues[0]!.message };
  const taken = await q('select 1 from fc.users where username = $1 and id <> $2', [wanted.data, user.id]);
  return taken.length ? { available: false, reason: 'That username is taken.' } : { available: true };
});

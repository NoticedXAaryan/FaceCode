import { z } from 'zod';
import { endOtherSessions } from '@/lib/auth';
import { hashPassword, verifyPassword } from '@/lib/crypto';
import { q } from '@/lib/db';
import { HttpError, parse, rateLimit, userRoute } from '@/lib/http';
import { password } from '@/lib/validation';

export const PUT = userRoute(async ({ req, user }) => {
  await rateLimit(`password:${user.id}`, 10, 900);
  const { current, next } = await parse(req, z.object({ current: z.string().max(200), next: password }));
  const [row] = await q<{ password_hash: string | null }>('select password_hash from fc.users where id = $1', [user.id]);
  if (row?.password_hash && !(await verifyPassword(current, row.password_hash))) {
    throw new HttpError(403, 'That isn’t your current password.', 'current');
  }
  await q('update fc.users set password_hash = $2 where id = $1', [user.id, await hashPassword(next)]);
  await endOtherSessions(user.id);
});

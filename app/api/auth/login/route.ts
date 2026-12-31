import { createSession } from '@/lib/auth';
import { verifyPassword } from '@/lib/crypto';
import { q } from '@/lib/db';
import { clientIp, HttpError, parse, publicRoute, rateLimit } from '@/lib/http';
import { login } from '@/lib/validation';

export const POST = publicRoute(async ({ req }) => {
  const { email, password } = await parse(req, login);
  await rateLimit(`login-ip:${clientIp(req)}`, 300, 900);
  await rateLimit(`login:${email}:${clientIp(req)}`, 10, 900);
  const [user] = await q<{ id: string; password_hash: string | null }>(
    'select id, password_hash from fc.users where email = $1',
    [email],
  );
  if (!(await verifyPassword(password, user?.password_hash))) {
    throw new HttpError(401, 'That email and password don’t match.');
  }
  await createSession(user!.id);
});

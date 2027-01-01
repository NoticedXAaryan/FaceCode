import { after } from 'next/server';
import { createSession } from '@/lib/auth';
import { hashPassword } from '@/lib/crypto';
import { q } from '@/lib/db';
import { mailEnabled } from '@/lib/env';
import { clientIp, HttpError, parse, publicRoute, rateLimit } from '@/lib/http';
import { sendVerification } from '@/lib/mail';
import { signup } from '@/lib/validation';

export const POST = publicRoute(async ({ req }) => {
  // Generous on purpose: a whole class or party may join from one Wi-Fi network at once.
  await rateLimit(`signup:${clientIp(req)}`, 300, 3600);
  const { name, email, password } = await parse(req, signup);
  const [user] = await q<{ id: string }>(
    `insert into fc.users (name, email, password_hash) values ($1, $2, $3)
     on conflict (email) do nothing returning id`,
    [name, email, await hashPassword(password)],
  );
  if (!user) throw new HttpError(409, 'There’s already an account with this email. Sign in instead.', 'email');
  await createSession(user.id);
  if (mailEnabled()) {
    after(() => sendVerification({ id: user.id, email }).catch((e) => console.error('Verification email failed', e)));
  }
});

import { after } from 'next/server';
import { z } from 'zod';
import { q } from '@/lib/db';
import { mailEnabled } from '@/lib/env';
import { clientIp, HttpError, parse, publicRoute, rateLimit } from '@/lib/http';
import { sendReset } from '@/lib/mail';
import { email as emailField } from '@/lib/validation';

export const POST = publicRoute(async ({ req }) => {
  if (!mailEnabled()) throw new HttpError(503, 'Email isn’t set up on this server, so passwords can’t be reset by email.');
  const { email } = await parse(req, z.object({ email: emailField }));
  await rateLimit(`forgot-ip:${clientIp(req)}`, 20, 3600);
  await rateLimit(`forgot:${email}`, 4, 3600);
  const [user] = await q<{ id: string }>('select id from fc.users where email = $1', [email]);
  // Sent after responding, so timing doesn't reveal whether the account exists.
  if (user) after(() => sendReset({ id: user.id, email }).catch((e) => console.error('Reset email failed', e)));
});

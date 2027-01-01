import { z } from 'zod';
import { sha256 } from '@/lib/crypto';
import { tx } from '@/lib/db';
import { mailEnabled } from '@/lib/env';
import { HttpError, parse, publicRoute, rateLimit, userRoute } from '@/lib/http';
import { sendVerification } from '@/lib/mail';

/** Uses the link. A POST from the page, so mail scanners that open links don't spend it. */
export const PUT = publicRoute(async ({ req }) => {
  const { token } = await parse(req, z.object({ token: z.string().max(100) }));
  await tx(async (q) => {
    const [row] = await q<{ user_id: string }>(
      `delete from fc.email_tokens where token_hash = $1 and purpose = 'verify' and expires_at > now() returning user_id`,
      [sha256(token)],
    );
    if (!row) throw new HttpError(410, 'This link has expired or was already used.');
    await q('update fc.users set email_verified_at = now() where id = $1', [row.user_id]);
  });
});

/** Sends a new link. */
export const POST = userRoute(async ({ user }) => {
  if (!mailEnabled()) throw new HttpError(503, 'Email isn’t set up on this server.');
  if (user.email_verified) return;
  await rateLimit(`verify:${user.id}`, 4, 3600);
  await sendVerification(user);
});

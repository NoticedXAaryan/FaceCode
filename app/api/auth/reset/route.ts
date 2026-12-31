import { z } from 'zod';
import { createSession } from '@/lib/auth';
import { hashPassword, sha256 } from '@/lib/crypto';
import { tx } from '@/lib/db';
import { clientIp, HttpError, parse, publicRoute, rateLimit } from '@/lib/http';
import { password as passwordField } from '@/lib/validation';

export const POST = publicRoute(async ({ req }) => {
  await rateLimit(`reset:${clientIp(req)}`, 20, 3600);
  const { token, password } = await parse(req, z.object({ token: z.string().max(100), password: passwordField }));
  const hash = await hashPassword(password);
  const userId = await tx(async (q) => {
    const [row] = await q<{ user_id: string }>(
      `delete from fc.email_tokens where token_hash = $1 and purpose = 'reset' and expires_at > now() returning user_id`,
      [sha256(token)],
    );
    if (!row) throw new HttpError(410, 'This link has expired or was already used. Ask for a new one.');
    await q(
      'update fc.users set password_hash = $2, email_verified_at = coalesce(email_verified_at, now()) where id = $1',
      [row.user_id, hash],
    );
    await q('delete from fc.sessions where user_id = $1', [row.user_id]);
    return row.user_id;
  });
  await createSession(userId);
});

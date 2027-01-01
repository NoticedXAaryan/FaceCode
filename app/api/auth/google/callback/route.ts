import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { z } from 'zod';
import { createSession } from '@/lib/auth';
import { tx } from '@/lib/db';
import { appUrl, googleEnabled } from '@/lib/env';
import { publicRoute } from '@/lib/http';
import { safeNext } from '@/lib/validation';

const Claims = z.object({
  iss: z.enum(['https://accounts.google.com', 'accounts.google.com']),
  aud: z.string(),
  sub: z.string(),
  email: z.string().toLowerCase(),
  email_verified: z.literal(true),
  name: z.string().default(''),
});

async function exchange(code: string) {
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: `${appUrl()}/api/auth/google/callback`,
      grant_type: 'authorization_code',
    }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Google refused the code: ${res.status}`);
  const { id_token } = (await res.json()) as { id_token: string };
  // Received directly from Google over TLS, so the signature needs no separate check.
  const claims = Claims.parse(JSON.parse(Buffer.from(id_token.split('.')[1]!, 'base64url').toString()));
  if (claims.aud !== process.env.GOOGLE_CLIENT_ID) throw new Error('Token was issued for another app');
  return claims;
}

export const GET = publicRoute(async ({ req }) => {
  const jar = await cookies();
  const saved = z
    .object({ state: z.string().min(1), next: z.string() })
    .safeParse(JSON.parse(jar.get('fc_oauth')?.value ?? 'null'));
  jar.delete({ name: 'fc_oauth', path: '/api/auth/google' });
  const params = req.nextUrl.searchParams;
  const code = params.get('code');
  const fail = () => NextResponse.redirect(`${appUrl()}/login?error=google`);
  if (!googleEnabled() || !saved.success || !code || params.get('state') !== saved.data.state) return fail();

  try {
    const claims = await exchange(code);
    const userId = await tx(async (q) => {
      const [known] = await q<{ id: string }>('select id from fc.users where google_sub = $1', [claims.sub]);
      if (known) return known.id;
      const [same] = await q<{ id: string; email_verified_at: Date | null }>(
        'select id, email_verified_at from fc.users where email = $1 for update',
        [claims.email],
      );
      if (same) {
        // Nobody had proved they own this address, so whoever set that password may
        // not be this person. Google just proved it: drop the old way in.
        if (!same.email_verified_at) {
          await q('update fc.users set password_hash = null where id = $1', [same.id]);
          await q('delete from fc.sessions where user_id = $1', [same.id]);
        }
        await q('update fc.users set google_sub = $2, email_verified_at = coalesce(email_verified_at, now()) where id = $1', [
          same.id,
          claims.sub,
        ]);
        return same.id;
      }
      const [created] = await q<{ id: string }>(
        `insert into fc.users (email, email_verified_at, google_sub, name) values ($1, now(), $2, $3) returning id`,
        [claims.email, claims.sub, claims.name.slice(0, 50)],
      );
      return created!.id;
    });
    await createSession(userId);
    return NextResponse.redirect(`${appUrl()}${safeNext(saved.data.next)}`);
  } catch (error) {
    console.error('Google sign-in failed', error);
    return fail();
  }
});

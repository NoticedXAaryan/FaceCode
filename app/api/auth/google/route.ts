import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import { randomToken } from '@/lib/crypto';
import { appUrl, googleEnabled, secureCookies } from '@/lib/env';
import { HttpError, publicRoute } from '@/lib/http';
import { safeNext } from '@/lib/validation';

export const GET = publicRoute(async ({ req }) => {
  if (!googleEnabled()) throw new HttpError(404, 'Google sign-in isn’t set up on this server.');
  const state = randomToken();
  (await cookies()).set('fc_oauth', JSON.stringify({ state, next: safeNext(req.nextUrl.searchParams.get('next')) }), {
    httpOnly: true,
    sameSite: 'lax',
    secure: secureCookies(),
    path: '/api/auth/google',
    maxAge: 600,
  });
  const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: `${appUrl()}/api/auth/google/callback`,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  }).toString();
  return NextResponse.redirect(url);
});

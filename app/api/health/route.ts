import { NextResponse } from 'next/server';
import { q } from '@/lib/db';
import { appSecret, appUrl, googleEnabled, mailEnabled } from '@/lib/env';

export const dynamic = 'force-dynamic';

/** 200 when the app can serve people. Says what is configured, never the values. */
export async function GET() {
  try {
    await q('select 1 from fc.users limit 1');
    appSecret();
    return NextResponse.json({ ok: true, email: mailEnabled(), google: googleEnabled(), url: Boolean(appUrl()) });
  } catch (error) {
    console.error('Health check failed', error);
    return NextResponse.json({ ok: false }, { status: 503 });
  }
}

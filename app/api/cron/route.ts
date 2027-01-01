import { NextResponse, type NextRequest } from 'next/server';
import { housekeeping } from '@/lib/housekeeping';
import { emptyTrash } from '@/lib/storage';

export const dynamic = 'force-dynamic';

/** Runs daily (see vercel.json), so photos go on time even if nobody signs in. It only ever deletes what is already past its date. */
export async function GET(req: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (process.env.NODE_ENV === 'production' && (!secret || req.headers.get('authorization') !== `Bearer ${secret}`)) return NextResponse.json({ error: 'Not found.' }, { status: 404 });
  await housekeeping();
  await emptyTrash(1000);
  return NextResponse.json({ ok: true });
}

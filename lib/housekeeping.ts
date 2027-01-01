import 'server-only';
import { q } from './db';

/** How long things are kept. The privacy page states these same numbers. */
export const KEEP = { inactiveFaceMonths: 12, activityDays: 90, addressHours: 24 };

/** Erases what is past its keep-by date. Runs whenever anyone signs in. */
export async function housekeeping() {
  await Promise.all([
    q(`delete from fc.faces f using fc.users u
       where u.id = f.user_id and u.last_seen_at < now() - make_interval(months => $1)`, [KEEP.inactiveFaceMonths]),
    q('delete from fc.recognitions where last_at < now() - make_interval(days => $1)', [KEEP.activityDays]),
    q('delete from fc.notifications where created_at < now() - make_interval(days => $1)', [KEEP.activityDays]),
    q('delete from fc.rate_limits where window_start < now() - make_interval(hours => $1)', [KEEP.addressHours]),
    q('delete from fc.sessions where expires_at < now()'),
    q('delete from fc.email_tokens where expires_at < now()'),
  ]);
}

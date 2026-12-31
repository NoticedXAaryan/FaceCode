import { getMyCircle } from '@/lib/circles';
import { inviteCode } from '@/lib/crypto';
import { q } from '@/lib/db';
import { HttpError, userRoute } from '@/lib/http';

/** Replaces the invite, so the old link and QR code stop working. */
export const POST = userRoute<{ id: string }>(async ({ params, user }) => {
  const circle = await getMyCircle(user.id, params.id);
  if (!circle) throw new HttpError(404, 'Not found.');
  if (circle.role === 'member') throw new HttpError(403, 'Only the owner and admins can replace the invite.');
  const code = inviteCode();
  await q('update fc.circles set invite_code = $2 where id = $1', [circle.id, code]);
  return { code };
});

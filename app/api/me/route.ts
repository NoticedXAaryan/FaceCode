import { after } from 'next/server';
import { z } from 'zod';
import { endSession } from '@/lib/auth';
import { removeMember } from '@/lib/circles';
import { verifyPassword } from '@/lib/crypto';
import { q, tx } from '@/lib/db';
import { HttpError, parse, rateLimit, userRoute } from '@/lib/http';
import { emptyTrash } from '@/lib/storage';
import { firstProfile, profile } from '@/lib/validation';

export const PATCH = userRoute(async ({ req, user }) => {
  await rateLimit(`profile:${user.id}`, 60, 600);
  const { adult, ...changes } = user.username
    ? { ...(await parse(req, profile)), adult: false }
    : await parse(req, firstProfile);
  const fields = Object.entries(changes).filter(([, value]) => value !== undefined);
  if (!fields.length) return;
  // Column names come from the schema's own keys, never from the request.
  const set = fields.map(([key], i) => `${key} = $${i + 2}`).join(', ');
  try {
    await q(`update fc.users set ${set}${adult ? ', adult_confirmed_at = now()' : ''} where id = $1`, [
      user.id,
      ...fields.map(([, value]) => value),
    ]);
  } catch (error) {
    if ((error as { code?: string }).code === '23505') throw new HttpError(409, 'That username is taken.', 'username');
    throw error;
  }
});

export const DELETE = userRoute(async ({ req, user }) => {
  await rateLimit(`delete:${user.id}`, 10, 900);
  const { confirm } = await parse(req, z.object({ confirm: z.string().max(200) }));
  const [row] = await q<{ password_hash: string | null }>('select password_hash from fc.users where id = $1', [user.id]);
  const ok = row?.password_hash
    ? await verifyPassword(confirm, row.password_hash)
    : confirm.trim().toLowerCase() === user.email;
  if (!ok) throw new HttpError(403, user.has_password ? 'That password isn’t right.' : 'That isn’t your email address.', 'confirm');
  await tx(async (run) => {
    const circles = await run<{ circle_id: string }>('select circle_id from fc.members where user_id = $1', [user.id]);
    for (const { circle_id } of circles) await removeMember(run, circle_id, user.id);
    await run('delete from fc.users where id = $1', [user.id]);
  });
  await endSession();
  after(() => emptyTrash());
});

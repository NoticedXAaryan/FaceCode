import 'server-only';
import { randomToken, sha256 } from './crypto';
import { q } from './db';
import { appUrl } from './env';

async function send(to: string, subject: string, text: string) {
  if (!process.env.RESEND_API_KEY) {
    if (process.env.NODE_ENV !== 'test') console.log(`\n--- Email to ${to}: ${subject}\n${text}\n---\n`);
    return;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to, subject, text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Email was not accepted: ${res.status} ${await res.text()}`);
}

export async function createEmailToken(userId: string, purpose: 'reset' | 'verify', hours: number): Promise<string> {
  const token = randomToken();
  await q('delete from fc.email_tokens where user_id = $1 and purpose = $2', [userId, purpose]);
  await q(
    `insert into fc.email_tokens (token_hash, user_id, purpose, expires_at)
     values ($1, $2, $3, now() + make_interval(hours => $4))`,
    [sha256(token), userId, purpose, hours],
  );
  return token;
}

export async function sendVerification(user: { id: string; email: string }) {
  const token = await createEmailToken(user.id, 'verify', 72);
  await send(
    user.email,
    'Confirm your email for FaceCode',
    `Confirm this is your address:\n${appUrl()}/verify?token=${token}\n\nThe link works for 3 days. If you didn't sign up for FaceCode, ignore this email.`,
  );
}

export async function sendReset(user: { id: string; email: string }) {
  const token = await createEmailToken(user.id, 'reset', 1);
  await send(
    user.email,
    'Reset your FaceCode password',
    `Choose a new password here:\n${appUrl()}/reset?token=${token}\n\nThe link works for 1 hour. If you didn't ask for this, ignore this email and your password stays the same.`,
  );
}

const production = process.env.NODE_ENV === 'production';

/** Public origin for links that leave the request, such as emails. */
export function appUrl(): string | null {
  const explicit = process.env.APP_URL?.replace(/\/+$/, '');
  if (explicit) return explicit;
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return production ? null : 'http://localhost:3000';
}

export function appSecret(): string {
  const secret = process.env.APP_SECRET;
  if (secret && secret.length >= 32) return secret;
  if (production) throw new Error('APP_SECRET must be set to at least 32 characters. See .env.example.');
  return 'development-only-secret-do-not-use-in-production';
}

/** In development, emails are printed to the terminal instead of being sent. */
export const mailEnabled = () =>
  !production || Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM && appUrl());

export const googleEnabled = () =>
  Boolean(process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && appUrl());

export const secureCookies = () => production && !appUrl()?.startsWith('http://');

/** Who is responsible for this site, for the privacy and terms pages. */
export const operator = () => ({
  name: process.env.OPERATOR_NAME?.trim() || 'the people who host this site',
  email: process.env.CONTACT_EMAIL?.trim() || null,
});

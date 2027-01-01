const production = process.env.NODE_ENV === 'production';

/** Public origin for links that leave the request, such as emails. */
export function appUrl(): string | null {
  const explicit = process.env.APP_URL?.replace(/\/+$/, '');
  if (explicit) return explicit;
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  if (vercel) return `https://${vercel}`;
  return production ? null : 'http://localhost:3000';
}

/**
 * Secrets for encrypting face data. The first one is used for new data, all of them for reading.
 * Without APP_SECRET, the database password stands in: it's equally private and never stored in the
 * database itself. Setting APP_SECRET later keeps older data readable.
 */
export function appSecrets(): string[] {
  const own = process.env.APP_SECRET ?? '';
  if (own && own.length < 32) throw new Error('APP_SECRET must be at least 32 characters. See .env.example.');
  let fallback = '';
  try {
    fallback = decodeURIComponent(new URL(process.env.DATABASE_URL ?? '').password);
  } catch {}
  const secrets = [own, fallback.length >= 12 ? `db:${fallback}` : ''].filter(Boolean);
  if (secrets.length) return secrets;
  if (production) throw new Error('Set APP_SECRET to at least 32 characters. See .env.example.');
  return ['development-only-secret-do-not-use-in-production'];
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

export type Storage =
  | { kind: 'bucket'; endpoint: string; bucket: string; region: string; accessKey: string; secretKey: string }
  | { kind: 'folder'; dir: string };
/** Where shared photos are kept: an S3-compatible bucket, or a folder on a server that has a disk. Null switches the feature off. */
export function storageSettings(): Storage | null {
  const { S3_ENDPOINT: endpoint, S3_BUCKET: bucket, S3_ACCESS_KEY_ID: accessKey, S3_SECRET_ACCESS_KEY: secretKey, S3_REGION, PHOTO_DIR } = process.env;
  if (endpoint && bucket && accessKey && secretKey) return { kind: 'bucket', endpoint, bucket, accessKey, secretKey, region: S3_REGION || 'auto' };
  if (PHOTO_DIR) return { kind: 'folder', dir: PHOTO_DIR };
  return production ? null : { kind: 'folder', dir: '.data/photos' };
}
export const photosEnabled = () => storageSettings() !== null;

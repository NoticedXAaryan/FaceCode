import 'server-only';
import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { appSecrets } from './env';

export const randomToken = () => randomBytes(32).toString('base64url');
export const sha256 = (value: string) => createHash('sha256').update(value).digest('hex');

/** Short, unambiguous and case-insensitive: 31^10, about 50 bits. */
export function inviteCode(): string {
  const alphabet = 'abcdefghjkmnpqrstuvwxyz23456789';
  let out = '';
  while (out.length < 10) {
    for (const byte of randomBytes(16)) if (byte < 248 && out.length < 10) out += alphabet[byte % 31];
  }
  return out;
}

const COST = { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 };
const derive = (password: string, salt: Buffer) =>
  new Promise<Buffer>((resolve, reject) =>
    scrypt(password.normalize('NFKC'), salt, 32, COST, (error, key) => (error ? reject(error) : resolve(key))),
  );

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  return `scrypt:${salt.toString('base64')}:${(await derive(password, salt)).toString('base64')}`;
}

const DECOY = `scrypt:${Buffer.alloc(16).toString('base64')}:${Buffer.alloc(32).toString('base64')}`;

/** Takes the same time whether or not the account exists. */
export async function verifyPassword(password: string, stored: string | null | undefined): Promise<boolean> {
  const [, salt, key] = (stored ?? DECOY).split(':');
  const actual = await derive(password, Buffer.from(salt!, 'base64'));
  return timingSafeEqual(actual, Buffer.from(key!, 'base64')) && Boolean(stored);
}

let faceKeys: Buffer[] | undefined;
const getFaceKeys = () =>
  (faceKeys ??= appSecrets().map((secret) => Buffer.from(hkdfSync('sha256', secret, '', 'facecode/face-template/v1', 32))));

/** AES-256-GCM, bound to its owner so a template cannot be moved to another account. */
export function sealTemplates(userId: string, templates: number[][]): Buffer {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', getFaceKeys()[0]!, iv).setAAD(Buffer.from(userId));
  const plain = Buffer.from(Float32Array.from(templates.flat()).buffer);
  const body = Buffer.concat([cipher.update(plain), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]);
}

function decrypt(key: Buffer, userId: string, data: Buffer): Buffer {
  const decipher = createDecipheriv('aes-256-gcm', key, data.subarray(0, 12))
    .setAAD(Buffer.from(userId))
    .setAuthTag(data.subarray(12, 28));
  return Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]);
}

export function openTemplates(userId: string, sealed: Uint8Array): Float32Array[] {
  const data = Buffer.from(sealed);
  let plain: Buffer | undefined;
  for (const key of getFaceKeys()) {
    try {
      plain = decrypt(key, userId, data);
      break;
    } catch {}
  }
  if (!plain) throw new Error('This face template can’t be read with the current secrets.');
  const all = new Float32Array(plain.length / 4);
  for (let i = 0; i < all.length; i++) all[i] = plain.readFloatLE(i * 4);
  return Array.from({ length: all.length / 128 }, (_, i) => all.subarray(i * 128, (i + 1) * 128));
}

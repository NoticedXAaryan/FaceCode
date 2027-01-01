import 'server-only';
import { createHash, createHmac } from 'node:crypto';
import { mkdir, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { q } from './db';
import { storageSettings } from './env';

/** Thumb for grids, view for a phone screen, original for keeping. */
export const SIZES = ['thumb', 'view', 'original'] as const;
export type Size = (typeof SIZES)[number];
export const MAX_BYTES: Record<Size, number> = { thumb: 300_000, view: 3_000_000, original: 40_000_000 };
const TYPE = 'image/jpeg';
const key = (id: string, size: Size) => `photos/${id}/${size}.jpg`;

const hash = (s: string) => createHash('sha256').update(s).digest('hex');
const hmac = (k: string | Buffer, s: string) => createHmac('sha256', k).update(s).digest();
const encode = (s: string) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

type Bucket = { endpoint: string; bucket: string; region: string; accessKey: string; secretKey: string };
/** An address that allows one thing, on one file, for a while. AWS Signature Version 4, which R2, S3 and most others speak. */
export function presign(b: Bucket, method: string, path: string, seconds: number, now = new Date(), headers: Record<string, string> = {}): string {
  const url = new URL(`${b.endpoint.replace(/\/+$/, '')}/${[b.bucket, ...path.split('/')].filter(Boolean).map(encode).join('/')}`);
  const time = now.toISOString().replace(/[-:]|\.\d+/g, '');
  const day = time.slice(0, 8);
  const scope = `${day}/${b.region}/s3/aws4_request`;
  const all = Object.entries({ host: url.host, ...headers }).sort(([x], [y]) => (x < y ? -1 : 1));
  const signed = all.map(([k]) => k).join(';');
  const query = Object.entries({
    'X-Amz-Algorithm': 'AWS4-HMAC-SHA256', 'X-Amz-Credential': `${b.accessKey}/${scope}`, 'X-Amz-Date': time, 'X-Amz-Expires': String(seconds), 'X-Amz-SignedHeaders': signed,
  }).map(([k, v]) => `${encode(k)}=${encode(v)}`).join('&');
  const request = [method, url.pathname, query, ...all.map(([k, v]) => `${k}:${v}`), '', signed, 'UNSIGNED-PAYLOAD'].join('\n');
  const signingKey = [b.region, 's3', 'aws4_request'].reduce<Buffer>((k, part) => hmac(k, part), hmac(`AWS4${b.secretKey}`, day));
  const signature = hmac(signingKey, ['AWS4-HMAC-SHA256', time, scope, hash(request)].join('\n')).toString('hex');
  return `${url.origin}${url.pathname}?${query}&X-Amz-Signature=${signature}`;
}

const HOUR = 3600;
/** Where a browser loads a photo from. Stays the same for an hour, so it can be cached, and stops working within two. */
export function readUrl(id: string, size: Size): string {
  const s = storageSettings();
  if (s?.kind !== 'bucket') return `/api/photos/${id}/${size}`;
  return presign(s, 'GET', key(id, size), 2 * HOUR, new Date(Math.floor(Date.now() / (HOUR * 1000)) * HOUR * 1000));
}
/** Where a browser sends one. Straight to the bucket, because photos are bigger than most hosts let a request be. */
export function writeUrl(id: string, size: Size): string {
  const s = storageSettings();
  return s?.kind === 'bucket' ? presign(s, 'PUT', key(id, size), HOUR, new Date(), { 'content-type': TYPE }) : `/api/photos/${id}/${size}`;
}

const file = (dir: string, id: string, size: Size) => join(dir, id, `${size}.jpg`);
function folder(): string {
  const s = storageSettings();
  if (s?.kind !== 'folder') throw new Error('Photos are not kept in a folder here');
  return s.dir;
}
export async function writeLocal(id: string, size: Size, data: Buffer) {
  await mkdir(join(folder(), id), { recursive: true });
  await writeFile(file(folder(), id, size), data);
}
export const readLocal = (id: string, size: Size): Promise<Buffer | null> => readFile(file(folder(), id, size)).catch(() => null);

/** Bytes that actually arrived, or null. */
export async function sizeOf(id: string, size: Size): Promise<number | null> {
  const s = storageSettings();
  if (!s) return null;
  if (s.kind === 'folder') return stat(file(s.dir, id, size)).then((f) => f.size, () => null);
  const res = await fetch(presign(s, 'HEAD', key(id, size), 60), { method: 'HEAD', cache: 'no-store' });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error(`Storage answered ${res.status} when asked about a photo`);
  return Number(res.headers.get('content-length') ?? 0);
}

async function erase(id: string) {
  const s = storageSettings();
  if (!s) return false;
  if (s.kind === 'folder') {
    await rm(join(s.dir, id), { recursive: true, force: true });
    return true;
  }
  const done = await Promise.all(SIZES.map(async (size) => {
    const res = await fetch(presign(s, 'DELETE', key(id, size), 60), { method: 'DELETE', cache: 'no-store' });
    return res.ok || res.status === 404;
  }));
  return done.every(Boolean);
}

/** An upload address works for an hour, so a file can still land after its photo is gone. Each one is erased again once that has passed. */
const LATE = `interval '70 minutes'`;

/** Deletes the files of photos that are gone from the database. What fails stays on the list for next time. */
export async function emptyTrash(max = 200) {
  const rows = await q<{ photo_id: string }>(`select photo_id from fc.photo_trash where erased_at is null or created_at < now() - ${LATE} order by created_at limit $1`, [max]);
  const gone: string[] = [];
  for (let i = 0; i < rows.length; i += 10) {
    await Promise.all(rows.slice(i, i + 10).map(async ({ photo_id: id }) => {
      if (await erase(id).catch((error) => void console.error('A photo could not be deleted from storage', error))) gone.push(id);
    }));
  }
  if (!gone.length) return;
  await q(`delete from fc.photo_trash where photo_id = any($1::uuid[]) and created_at < now() - ${LATE}`, [gone]);
  await q('update fc.photo_trash set erased_at = now() where photo_id = any($1::uuid[])', [gone]);
}

'use client';

import { MAX_PHOTO_FACES } from '@/lib/constants';
import { exposure, eyesOpen, faceScore, fingerprint, sharpness, type Pixels } from '@/lib/look';
import { loadReader } from '../face/engine';
import { cleanJpeg } from './jpeg';

export type Reading = {
  hash: string;
  taken_at: string | null;
  width: number;
  height: number;
  quality: number;
  look: string;
  faces: { numbers: number[] | null; size: number; score: number }[];
  thumb: Blob;
  view: Blob;
};
/** The file can't be opened here. */
export class Unreadable extends Error {}

const canvas = (width: number, height: number) => Object.assign(document.createElement('canvas'), { width: Math.max(1, Math.round(width)), height: Math.max(1, Math.round(height)) });
const draw = (source: CanvasImageSource, width: number, height: number) => {
  const c = canvas(width, height);
  const context = c.getContext('2d', { willReadFrequently: true })!;
  context.fillStyle = '#fff'; // See-through parts of a screenshot would turn black.
  context.fillRect(0, 0, c.width, c.height);
  context.drawImage(source, 0, 0, c.width, c.height);
  return c;
};
const pixels = (c: HTMLCanvasElement): Pixels => c.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, c.width, c.height);
const jpeg = (c: HTMLCanvasElement, quality: number) =>
  new Promise<Blob>((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Unreadable())), 'image/jpeg', quality));
const fit = (w: number, h: number, max: number) => Math.min(1, max / Math.max(w, h));
const open = (file: Blob) => createImageBitmap(file, { imageOrientation: 'from-image' }).catch(() => { throw new Unreadable(); });

/** Everything about a photo that's worked out here, on the phone, before anything is sent. */
export async function readPhoto(file: File): Promise<Reading> {
  const bytes = new Uint8Array(await file.arrayBuffer().catch(() => { throw new Unreadable(); }));
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', bytes)), (b) => b.toString(16).padStart(2, '0')).join('');
  const notes = cleanJpeg(bytes)?.notes;
  const photo = await open(file);
  try {
    const { width, height } = photo;
    const k = fit(width, height, 1600);
    const small = draw(photo, width * k, height * k);
    const t = fit(width, height, 480);
    const [view, thumb] = await Promise.all([jpeg(small, 0.82), jpeg(draw(small, width * t, height * t), 0.76)]);
    const found = await (await loadReader())(photo, small);
    const measured = draw(small, 384, 384);
    const faces = found.map((f) => ({
      numbers: f.numbers?.map((n) => Math.round(n * 1e5) / 1e5) ?? null,
      size: Math.min(1, f.box.width),
      score: faceScore(eyesOpen(f.points), f.yaw, sharpness(pixels(draw(f.crop, 120, 120)))),
    }));
    return {
      hash, width, height, view, thumb,
      taken_at: notes?.takenAt ?? null,
      quality: 0.6 * sharpness(pixels(measured)) + 0.4 * exposure(pixels(measured)),
      look: fingerprint(pixels(draw(small, 9, 8))),
      faces: faces.sort((a, b) => b.size - a.size).slice(0, MAX_PHOTO_FACES),
    };
  } finally {
    photo.close();
  }
}

/** The full-size picture, with where it was taken and everything else hidden in the file left out. */
export async function readOriginal(file: File): Promise<Blob> {
  const clean = cleanJpeg(new Uint8Array(await file.arrayBuffer()));
  if (clean) return new Blob(clean.parts, { type: 'image/jpeg' });
  const photo = await open(file);
  try {
    return await jpeg(draw(photo, photo.width, photo.height), 0.92);
  } finally {
    photo.close();
  }
}

'use client';

import type { Color } from '@/lib/constants';
import type { Box } from '../face/engine';

export type Tag = { box: Box; name: string; color: Color };

const COLORS: Record<Color, [string, string]> = {
  sun: ['#ffd21f', '#15171c'], tomato: ['#ff6a4a', '#15171c'], rose: ['#ff9ac1', '#15171c'], violet: ['#6b4ce6', '#fff'],
  cobalt: ['#2a55f5', '#fff'], teal: ['#2cc4b2', '#15171c'], leaf: ['#6fd07a', '#15171c'],
};
const FONT = '"Gabarito Variable", system-ui, sans-serif';

/** The selfie with everyone's name tag on, framed as one big tag. Drawn here, on the phone. */
export async function drawPicture(photo: HTMLCanvasElement, tags: Tag[], { left, right }: { left: string; right: string }): Promise<Blob> {
  await document.fonts.load(`800 40px ${FONT}`).catch(() => {});
  const W = photo.width;
  const unit = Math.min(W, photo.height) / 100;
  const pad = unit * 4;
  const head = unit * 15;
  const foot = unit * 12;
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W + pad * 2);
  canvas.height = Math.round(photo.height + head + foot);
  const c = canvas.getContext('2d')!;
  const box = (x: number, y: number, w: number, h: number, r: number) => { c.beginPath(); c.roundRect(x, y, w, h, r); };
  const write = (text: string, x: number, y: number, size: number, align: CanvasTextAlign, max?: number) => {
    c.font = `800 ${size}px ${FONT}`;
    c.textAlign = align;
    c.textBaseline = 'middle';
    c.fillText(text, x, y, max);
  };

  c.fillStyle = '#ffd21f';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.fillStyle = '#15171c';
  write('You had to be there', canvas.width / 2, head * 0.53, unit * 8.5, 'center');
  write(right, canvas.width - pad * 1.3, canvas.height - foot * 0.5, unit * 4.6, 'right');
  const room = canvas.width - pad * 3.5 - c.measureText(right).width;
  write(left, pad * 1.3, canvas.height - foot * 0.5, unit * 4.6, 'left', room);

  c.save();
  box(pad, head, W, photo.height, unit * 5);
  c.clip();
  c.drawImage(photo, pad, head);
  c.restore();

  for (const { box: face, name, color } of tags) {
    const [fill, ink] = COLORS[color];
    const size = Math.max(unit * 4.2, Math.min(face.width * 0.34, unit * 10));
    c.font = `800 ${size}px ${FONT}`;
    const w = Math.max(c.measureText(name).width + size * 1.5, size * 3.4);
    const h = size * 2.35;
    const x = Math.max(pad + unit, Math.min(pad + face.x + face.width / 2 - w / 2, pad + W - w - unit));
    const y = Math.min(head + face.y + face.height * 1.06, head + photo.height - h - unit);
    c.save();
    c.shadowColor = 'rgb(0 0 0 / .35)';
    c.shadowBlur = size * 0.5;
    c.shadowOffsetY = size * 0.15;
    c.fillStyle = fill;
    box(x, y, w, h, size * 0.5);
    c.fill();
    c.restore();
    c.fillStyle = ink;
    write('Hello, I’m', x + w / 2, y + size * 0.42, size * 0.42, 'center');
    c.fillStyle = '#fff';
    box(x + size * 0.14, y + size * 0.78, w - size * 0.28, h - size * 0.92, size * 0.36);
    c.fill();
    c.fillStyle = '#15171c';
    write(name, x + w / 2, y + size * 1.54, size, 'center');
  }
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('The picture could not be made'))), 'image/jpeg', 0.88));
}

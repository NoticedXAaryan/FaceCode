/** Simple measures of how a picture turned out. Shared by the phone that reads it and the tests. */

export type Pixels = { data: Uint8ClampedArray | Uint8Array; width: number; height: number };
const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const toGrey = ({ data, width, height }: Pixels): Float32Array => {
  const out = new Float32Array(width * height);
  for (let i = 0; i < out.length; i++) out[i] = 0.3 * data[i * 4]! + 0.59 * data[i * 4 + 1]! + 0.11 * data[i * 4 + 2]!;
  return out;
};

/** 0 blurred, 1 crisp. Edges in a blurred picture are soft, so neighbours barely differ. Only compare pictures of one size. */
export function sharpness(p: Pixels): number {
  const g = toGrey(p);
  let sum = 0, squares = 0, n = 0;
  for (let y = 1; y < p.height - 1; y++) for (let x = 1; x < p.width - 1; x++) {
    const i = y * p.width + x;
    const edge = g[i - 1]! + g[i + 1]! + g[i - p.width]! + g[i + p.width]! - 4 * g[i]!;
    sum += edge; squares += edge * edge; n++;
  }
  const variance = n ? squares / n - (sum / n) ** 2 : 0;
  return clamp((Math.log10(variance + 1) - 1) / 2);
}

/** 0 nearly black or blown out, 1 well lit. */
export function exposure(p: Pixels): number {
  const g = toGrey(p);
  let sum = 0, lost = 0;
  for (const v of g) { sum += v; if (v < 8 || v > 250) lost++; }
  const mean = sum / (g.length || 1);
  return clamp(1 - Math.max(0, Math.abs(mean - 125) - 45) / 80) * clamp(1 - (lost / (g.length || 1) - 0.1) / 0.5);
}

type Point = { x: number; y: number };
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
/** From the 68 points of a face: 0 shut, 1 open. */
export function eyesOpen(points: Point[]): number {
  const eye = (i: number) => (gap(points[i + 1]!, points[i + 5]!) + gap(points[i + 2]!, points[i + 4]!)) / (2 * gap(points[i]!, points[i + 3]!) || 1);
  return clamp((Math.min(eye(36), eye(42)) - 0.16) / 0.1);
}

/** How good one face looks: eyes open, turned to the camera, in focus. */
export const faceScore = (eyes: number, yaw: number, sharp: number) => clamp(0.45 * eyes + 0.25 * clamp(1.15 - Math.abs(yaw)) + 0.3 * sharp);

/** 64 bits that stay nearly the same when a picture is resized or shot again a second later. Takes a 9 by 8 picture. */
export function fingerprint(p: Pixels): string {
  const g = toGrey(p);
  let out = '';
  for (let y = 0; y < 8; y++) {
    let byte = 0;
    for (let x = 0; x < 8; x++) byte = (byte << 1) | Number(g[y * 9 + x]! > g[y * 9 + x + 1]!);
    out += byte.toString(16).padStart(2, '0');
  }
  return out;
}
export function difference(a: string, b: string): number {
  if (a.length !== 16 || b.length !== 16) return 64;
  let bits = 0;
  for (let i = 0; i < 16; i++) for (let x = parseInt(a[i]!, 16) ^ parseInt(b[i]!, 16); x; x &= x - 1) bits++;
  return bits;
}

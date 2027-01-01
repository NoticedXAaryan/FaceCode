import { difference } from './look';
import type { Photo } from './photos';

export type Pick = { id: string; why: string };
type Shot = Of<Photo, 'id' | 'taken_at' | 'look' | 'quality' | 'my_score' | 'low_score' | 'people' | 'asking'>;
type Of<T, K extends keyof T> = { [P in K]: T[P] };

const SECONDS = 1000;
const time = (p: Shot) => (p.taken_at ? Date.parse(`${p.taken_at}Z`) : null);

/** Two goes at the same picture: taken moments apart and alike, or so alike it doesn't matter when. */
function same(a: Shot, b: Shot): boolean {
  const apart = difference(a.look, b.look);
  const [x, y] = [time(a), time(b)];
  return apart <= 4 || (x !== null && y !== null && Math.abs(x - y) <= 20 * SECONDS && apart <= 16);
}

/** Puts every go at the same picture together. */
export function groups<T extends Shot>(photos: T[]): T[][] {
  const out: T[][] = [];
  for (const p of photos) {
    const group = out.find((g) => g.some((o) => same(o, p)));
    if (group) group.push(p); else out.push([p]);
  }
  return out;
}

const worth = (p: Shot) =>
  p.my_score !== null ? 0.5 * p.my_score + 0.25 * (p.low_score ?? p.my_score) + 0.25 * p.quality
    : p.low_score !== null ? 0.5 * p.low_score + 0.5 * p.quality
      : 0.85 * p.quality;

/** The best of each picture, best first: you looking good, then everyone else, then the picture itself. */
export function picks<T extends Shot>(photos: T[], max = 6): Pick[] {
  return groups(photos.filter((p) => !p.asking))
    .map((group) => ({ group, best: group.reduce((a, b) => (worth(b) > worth(a) ? b : a)) }))
    .filter(({ best }) => worth(best) >= 0.5)
    .sort((a, b) => worth(b.best) - worth(a.best))
    .slice(0, max)
    .map(({ group, best }) => ({
      id: best.id,
      why: group.length > 1 ? `Best of ${group.length} like it`
        : best.people.length > 1 && (best.low_score ?? 0) >= 0.7 ? 'Everyone looks good'
          : (best.my_score ?? 0) >= 0.7 ? 'You look good' : best.quality >= 0.7 ? 'Sharp and well lit' : 'Worth a look',
    }));
}

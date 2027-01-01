/** Shared by server and browser. Descriptors come from a 128-d ResNet face model. */

export const DIMENSIONS = 128;
/** At or below this distance two faces are treated as the same person. */
export const MATCH_DISTANCE = 0.52;
/** If the runner-up is this close behind, ask instead of guessing. */
export const AMBIGUITY_MARGIN = 0.05;
/** Samples of one person at different angles drift further apart than this only by mistake. */
export const SAME_PERSON_DISTANCE = 0.65;

export function distance(a: ArrayLike<number>, b: ArrayLike<number>): number {
  let sum = 0;
  for (let i = 0; i < DIMENSIONS; i++) sum += (a[i]! - b[i]!) ** 2;
  return Math.sqrt(sum);
}

/** Stricter than for a selfie, which its taker checks: a photo sent to the wrong person can't be unsent. */
export const PHOTO_DISTANCE = 0.5;

const nearest = (face: ArrayLike<number>, templates: ArrayLike<number>[]) => Math.min(...templates.map((t) => distance(face, t)));

/**
 * Works out who is who in a photo. Nobody can be in it twice, so the closest face gets the name.
 * A face that could be two people is nobody until someone says so.
 */
export function assign(faces: (ArrayLike<number> | null)[], people: { id: string; templates: ArrayLike<number>[] }[]): (string | null)[] {
  const pairs = faces.flatMap((face, i) => {
    if (!face) return [];
    const ranked = people.map((p) => ({ i, id: p.id, d: nearest(face, p.templates) })).sort((a, b) => a.d - b.d);
    const [best, next] = ranked;
    return best && best.d <= PHOTO_DISTANCE && !(next && next.d - best.d < AMBIGUITY_MARGIN) ? [best] : [];
  });
  const out: (string | null)[] = faces.map(() => null);
  for (const { i, id } of pairs.sort((a, b) => a.d - b.d)) if (!out.includes(id)) out[i] = id;
  return out;
}

/** Returns the id of the match, several ids when it is too close to call, or none. */
export function identify(face: ArrayLike<number>, people: { id: string; templates: ArrayLike<number>[] }[]): string[] {
  const ranked = people
    .map((p) => ({ id: p.id, d: nearest(face, p.templates) }))
    .filter((p) => p.d <= MATCH_DISTANCE)
    .sort((a, b) => a.d - b.d);
  const best = ranked[0];
  if (!best) return [];
  return ranked.filter((p) => p.d - best.d < AMBIGUITY_MARGIN).slice(0, 3).map((p) => p.id);
}

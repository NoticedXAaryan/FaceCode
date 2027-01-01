import { z } from 'zod';
import { COLORS, EMOJI, MAX_FACES, MAX_LINKS, MAX_PHOTO_FACES, VISIBILITIES } from './constants';
import { DIMENSIONS } from './face-match';
import { normaliseLink } from './platforms';

const text = (label: string, max: number) =>
  z.string().trim().max(max, `${label} can be up to ${max} characters.`);

export const email = z.string().trim().toLowerCase().max(254).pipe(z.email('That email address doesn’t look right.'));
export const password = z
  .string()
  .min(10, 'Use at least 10 characters.')
  .max(200, 'Use fewer than 200 characters.')
  .refine((p) => new Set(p.toLowerCase()).size >= 5, 'That password is too easy to guess.');
export const username = z
  .string()
  .trim()
  .toLowerCase()
  .regex(/^[a-z0-9_]{3,20}$/, 'Use 3–20 letters, numbers or underscores.');
export const personName = text('Your name', 50).min(1, 'Add your name.');

export const signup = z.object({
  name: personName,
  email,
  password,
});
export const login = z.object({ email, password: z.string().min(1, 'Enter your password.').max(200) });

export const profile = z
  .object({
    name: personName,
    username,
    headline: text('The line under your name', 80),
    bio: text('Your bio', 280),
    color: z.enum(COLORS),
    is_public: z.boolean(),
  })
  .partial();

/** First save: these three are needed before anything else works. */
export const firstProfile = profile.required({ name: true, username: true }).extend({
  adult: z.literal(true, 'FaceCode is for people aged 18 and over.'),
});

export const links = z.object({
  links: z
    .array(
      z
        .object({ platform: z.string().max(20), value: z.string().max(300), visibility: z.enum(VISIBILITIES) })
        .transform((link, ctx) => {
          const value = normaliseLink(link.platform, link.value);
          if (value) return { ...link, value };
          ctx.addIssue({ code: 'custom', message: 'That doesn’t look right for this kind of link.' });
          return z.NEVER;
        }),
    )
    .max(MAX_LINKS, `You can add up to ${MAX_LINKS} links.`),
});

const face = z.array(z.number().min(-2).max(2)).length(DIMENSIONS);
export const enrolment = z.object({ templates: z.array(face).min(2).max(6), consent: z.literal(true) });
export const scan = z.object({ faces: z.array(face).min(1).max(MAX_FACES) });

/** A day in the taker's own calendar: today, give or take the time zones. */
const today = z.iso.date().refine((d) => Math.abs(Date.parse(`${d}T12:00:00Z`) - Date.now()) < 38 * 3_600_000, 'Check the date on your phone.');
export const moment = z.object({
  circle_id: z.uuid(),
  faces: z.array(face).max(MAX_FACES),
  people: z.array(z.uuid()).min(1, 'Add at least one other person.').max(30),
  day: today,
  caption: text('The caption', 80),
});

export const circle = z.object({
  name: text('The name', 60).min(2, 'Give your circle a name.'),
  description: text('The description', 200),
  emoji: z.enum(EMOJI as [string, ...string[]]),
  color: z.enum(COLORS),
  ends_at: z.iso.datetime().nullable(),
  photos_people: z.enum(['people', 'everyone']).default('people'),
  photos_unknown: z.enum(['ask', 'people']).default('ask'),
  photos_empty: z.enum(['everyone', 'me']).default('everyone'),
});

const share = z.number().min(0).max(1);
/** The camera's own clock, as it wrote it. A date that can't be right is treated as no date. */
const takenAt = z.string().regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/).nullable().catch(null)
  .transform((t) => (t && Date.parse(`${t}Z`) > Date.UTC(2000, 0) && Date.parse(`${t}Z`) < Date.now() + 38 * 3_600_000 ? t : null));
export const photo = z.object({
  circle_id: z.uuid(),
  hash: z.string().regex(/^[0-9a-f]{64}$/),
  taken_at: takenAt,
  width: z.int().min(1).max(50_000),
  height: z.int().min(1).max(50_000),
  quality: share,
  look: z.string().regex(/^[0-9a-f]{16}$/),
  /** `size` is the face's width as a share of the picture's. `numbers` is null when it couldn't be read. */
  faces: z.array(z.object({ numbers: face.nullable(), size: share, score: share })).max(MAX_PHOTO_FACES),
});
export const audience = z.object({ ids: z.array(z.uuid()).min(1).max(500), audience: z.enum(['people', 'everyone', 'me']) });
export const note = z.object({ body: text('Your note', 1000) });

/** Only paths on this site, so ?next= cannot send people elsewhere. */
export function safeNext(value: unknown, fallback = '/circles'): string {
  if (typeof value !== 'string' || !/^\/(?![/\\])/.test(value) || /[\\\s]/.test(value)) return fallback;
  return value.startsWith('/api/') ? fallback : value;
}

import { expect, it } from 'vitest';
import { cleanJpeg } from '@/components/photos/jpeg';
import { assign } from '@/lib/face-match';
import { difference, exposure, eyesOpen, fingerprint, sharpness } from '@/lib/look';
import { groups, picks } from '@/lib/picks';
import { face } from './helpers';

const picture = (width: number, height: number, at: (x: number, y: number) => number) => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.fill(at(x, y), (y * width + x) * 4, (y * width + x) * 4 + 3);
  return { data, width, height };
};

const ascii = (s: string) => [...s].map((c) => c.charCodeAt(0));
const segment = (marker: number, body: number[]) => [0xff, marker, (body.length + 2) >> 8, (body.length + 2) & 255, ...body];
/** A little-endian camera note: turned sideways, taken on New Year's Eve, at a place. */
function cameraNote() {
  const le = (n: number, bytes: number) => Array.from({ length: bytes }, (_, i) => (n >> (8 * i)) & 255);
  const entry = (tag: number, type: number, count: number, value: number) => [...le(tag, 2), ...le(type, 2), ...le(count, 4), ...le(value, 4)];
  const tiff = [
    ...ascii('II'), 42, 0, ...le(8, 4),
    ...le(3, 2), ...entry(0x0112, 3, 1, 6), ...entry(0x8769, 4, 1, 50), ...entry(0x8825, 4, 1, 88), ...le(0, 4),
    ...le(1, 2), ...entry(0x9003, 2, 20, 68), ...le(0, 4), ...ascii('2026:12:31 23:58:07\0'), ...ascii('GPS 15.2993N 74.124E'),
  ];
  return segment(0xe1, [...ascii('Exif\0\0'), ...tiff]);
}

it('takes the place out of a photo and leaves the picture alone', () => {
  const scan = [...segment(0xda, [1, 2, 3]), 9, 8, 0xff, 0, 7, 0xff, 0xd9];
  const colour = segment(0xe2, ascii('ICC_PROFILE\0abc'));
  const table = segment(0xdb, [5, 5, 5]);
  const file = new Uint8Array([0xff, 0xd8, ...segment(0xe0, ascii('JFIF\0')), ...cameraNote(), ...segment(0xe1, ascii('http://ns.adobe.com/xap GPSLatitude')), ...colour, ...table, ...segment(0xfe, ascii('secret')), ...scan, ...ascii('hidden second picture GPS')]);
  const { parts, notes } = cleanJpeg(file)!;
  expect(notes).toEqual({ orientation: 6, takenAt: '2026-12-31T23:58:07' });
  const out = Uint8Array.from(parts.flatMap((p) => [...p]));
  const text = String.fromCharCode(...out);
  for (const word of ['GPS', 'secret', 'hidden', 'adobe']) expect(text).not.toContain(word);
  expect(text).toContain('ICC_PROFILE');
  expect(text.endsWith(String.fromCharCode(...table, ...scan))).toBe(true);
  // What we wrote can be read back, by us and by the next cleaning.
  expect(cleanJpeg(out)!.notes).toEqual(notes);
  expect(Uint8Array.from(cleanJpeg(out)!.parts.flatMap((p) => [...p]))).toEqual(out);
});

it('doesn’t trip over files that aren’t what they say', () => {
  expect(cleanJpeg(new Uint8Array(ascii('\x89PNG\r\n')))).toBeNull();
  expect(cleanJpeg(new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0xff]))).toBeNull();
  const scan = [...segment(0xda, [1]), 1, 0xff, 0xd9];
  const broken = segment(0xe1, [...ascii('Exif\0\0'), ...ascii('II'), 42, 0, 255, 255, 0, 0, 0, 0, 0, 0]);
  expect(cleanJpeg(new Uint8Array([0xff, 0xd8, ...broken, ...scan]))!.notes).toEqual({ orientation: 1, takenAt: null });
});

it('tells sharp from blurred and light from dark', () => {
  const crisp = picture(64, 64, (x) => (x % 8 < 4 ? 60 : 190));
  const soft = picture(64, 64, (x) => 125 + 65 * Math.sin((x / 64) * Math.PI * 2));
  expect(sharpness(crisp)).toBeGreaterThan(sharpness(soft) + 0.4);
  expect(exposure(crisp)).toBe(1);
  expect(exposure(picture(8, 8, () => 5))).toBe(0);
  const eye = (open: number) => Array.from({ length: 48 }, (_, i) => { const k = (i - 36) % 6; return { x: [0, 1, 2, 3, 2, 1][k] ?? 0, y: k === 1 || k === 2 ? open / 2 : k > 3 ? -open / 2 : 0 }; });
  expect([eyesOpen(eye(0.3)), eyesOpen(eye(0.9))]).toEqual([0, 1]);
});

it('recognises the same picture taken twice', () => {
  const a = fingerprint(picture(9, 8, (x, y) => (x * 37 + y * 91) % 255));
  const b = fingerprint(picture(9, 8, (x, y) => ((x * 37 + y * 91) % 255) * 0.9 + 5));
  const c = fingerprint(picture(9, 8, (x, y) => (x * 101 + y * 13) % 255));
  expect(difference(a, b)).toBeLessThanOrEqual(2);
  expect(difference(a, c)).toBeGreaterThan(16);
});

it('picks one of each picture, and the one where you look best', () => {
  const shot = (id: string, over: object) => ({ id, taken_at: '2026-12-31T20:00:00', look: '0000000000000000', quality: 0.8, my_score: 0.8 as number | null, low_score: 0.8 as number | null, people: [{}, {}] as never[], asking: false, ...over });
  const burst = [shot('blink', { my_score: 0.2, low_score: 0.2 }), shot('good', { taken_at: '2026-12-31T20:00:03' }), shot('blurred', { taken_at: '2026-12-31T20:00:05', quality: 0.1 })];
  const view = shot('sunset', { look: 'ffffffff00000000', quality: 0.95, my_score: null, low_score: null, people: [] });
  const dark = shot('dark', { look: '00ff00ff00ff00ff', quality: 0.1, my_score: 0.3, low_score: 0.1 });
  const held = shot('held', { look: 'f0f0f0f0f0f0f0f0', asking: true });
  expect(groups([...burst, view, dark]).map((g) => g.length)).toEqual([3, 1, 1]);
  expect(picks([...burst, view, dark, held]).sort((a, b) => a.id.localeCompare(b.id))).toEqual([{ id: 'good', why: 'Best of 3 like it' }, { id: 'sunset', why: 'Sharp and well lit' }]);
});

it('gives each name to one face, and doesn’t guess between two people', () => {
  const people = [{ id: 'ana', templates: [face(1)] }, { id: 'ben', templates: [face(2)] }];
  const near = face(1).map((v, i) => v + (i % 2 ? 0.01 : -0.01));
  expect(assign([near, face(1), face(2), null, face(3)], people)).toEqual([null, 'ana', 'ben', null, null]);
  const twins = [{ id: 'ana', templates: [face(1)] }, { id: 'bea', templates: [face(1).map((v) => v + 0.003)] }];
  expect(assign([face(1)], twins)).toEqual([null]);
});

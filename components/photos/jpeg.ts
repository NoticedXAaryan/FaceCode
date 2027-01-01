/** Reads and rewrites the notes a camera leaves inside a JPEG. Pure byte work, no browser needed. */

const ORIENTATION = 0x0112;
const DATE = 0x0132;
const EXIF_POINTER = 0x8769;
const DATE_TAKEN = 0x9003;

export type Notes = { orientation: number; /** YYYY-MM-DDTHH:MM:SS by the camera's clock. */ takenAt: string | null };

function readExif(tiff: DataView): Notes {
  const notes: Notes = { orientation: 1, takenAt: null };
  const dates: Record<number, string> = {};
  try {
    const little = tiff.getUint16(0) === 0x4949;
    const u16 = (o: number) => tiff.getUint16(o, little);
    const u32 = (o: number) => tiff.getUint32(o, little);
    const text = (entry: number) => {
      const length = u32(entry + 4);
      const from = length > 4 ? u32(entry + 8) : entry + 8;
      let out = '';
      for (let i = 0; i < Math.min(length, 19); i++) out += String.fromCharCode(tiff.getUint8(from + i));
      return out;
    };
    const walk = (at: number, deep: boolean) => {
      for (let i = 0, n = u16(at); i < n; i++) {
        const entry = at + 2 + i * 12;
        const tag = u16(entry);
        if (tag === ORIENTATION) notes.orientation = u16(entry + 8);
        else if (tag === DATE || tag === DATE_TAKEN) dates[tag] = text(entry);
        else if (tag === EXIF_POINTER && deep) walk(u32(entry + 8), false);
      }
    };
    walk(u32(4), true);
  } catch {
    // Cut short or damaged. Keep what was readable.
  }
  const match = /^(\d{4}):(\d\d):(\d\d) (\d\d:\d\d:\d\d)$/.exec(dates[DATE_TAKEN] ?? dates[DATE] ?? '');
  if (match && match[1] !== '0000') notes.takenAt = `${match[1]}-${match[2]}-${match[3]}T${match[4]}`;
  if (notes.orientation < 1 || notes.orientation > 8) notes.orientation = 1;
  return notes;
}

/** A new note with only which way up the picture goes and when it was taken. */
function writeExif({ orientation, takenAt }: Notes): Uint8Array<ArrayBuffer> {
  const date = takenAt ? `${takenAt.slice(0, 10).replaceAll('-', ':')} ${takenAt.slice(11)}\0` : '';
  const second = 8 + 2 + 24 + 4; // where the list holding the date starts
  const tiff = new Uint8Array(date ? second + 2 + 12 + 4 + 20 : 8 + 2 + 12 + 4);
  const v = new DataView(tiff.buffer);
  v.setUint32(0, 0x4d4d002a);
  v.setUint32(4, 8);
  v.setUint16(8, date ? 2 : 1);
  const entry = (at: number, tag: number, type: number, count: number, value: number) => {
    v.setUint16(at, tag);
    v.setUint16(at + 2, type);
    v.setUint32(at + 4, count);
    if (type === 3) v.setUint16(at + 8, value); else v.setUint32(at + 8, value);
  };
  entry(10, ORIENTATION, 3, 1, orientation);
  if (date) {
    entry(22, EXIF_POINTER, 4, 1, second);
    v.setUint16(second, 1);
    entry(second + 2, DATE_TAKEN, 2, 20, second + 18);
    for (let i = 0; i < 20; i++) tiff[second + 18 + i] = date.charCodeAt(i);
  }
  const out = new Uint8Array(10 + tiff.length);
  out.set([0xff, 0xe1, 0, 0, 0x45, 0x78, 0x69, 0x66, 0, 0]);
  new DataView(out.buffer).setUint16(2, 8 + tiff.length);
  out.set(tiff, 10);
  return out;
}

type Bytes = Uint8Array<ArrayBuffer>;
const starts = (b: Bytes, at: number, text: string) => [...text].every((c, i) => b[at + i] === c.charCodeAt(0));

/**
 * The same picture, bit for bit, without where it was taken, which phone took it, or anything else
 * hidden in the file. Keeps the date, the way up and the colour profile. Null if it isn't a JPEG.
 */
export function cleanJpeg(b: Bytes): { parts: Bytes[]; notes: Notes } | null {
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  let notes: Notes = { orientation: 1, takenAt: null };
  const keep: Bytes[] = [];
  let at = 2;
  while (at + 4 <= b.length) {
    if (b[at] !== 0xff) return null;
    const marker = b[at + 1]!;
    if (marker === 0xff) { at++; continue; }
    const end = at + 2 + ((b[at + 2]! << 8) | b[at + 3]!);
    if (end > b.length) return null;
    if (marker === 0xda) {
      // Picture data. Runs to the end marker; phones hide second pictures and video after it.
      let i = end;
      while (i + 1 < b.length) {
        const next = b[i + 1]!;
        if (b[i] !== 0xff || next === 0 || next === 0xff || (next >= 0xd0 && next <= 0xd7)) i++;
        else if (next === 0xd9) break;
        else i += 2 + ((b[i + 2]! << 8) | b[i + 3]!); // Another pass over the picture, with tables of its own.
      }
      return { notes, parts: [b.subarray(0, 2), writeExif(notes), ...keep, b.subarray(at, Math.min(i + 2, b.length))] };
    }
    if (marker === 0xe1 && starts(b, at + 4, 'Exif\0\0') && end - at > 18) notes = readExif(new DataView(b.buffer, b.byteOffset + at + 10, end - at - 10));
    const colour = marker === 0xe2 && starts(b, at + 4, 'ICC_PROFILE');
    const adobe = marker === 0xee; // Says how the colours are stored.
    const extra = (marker >= 0xe0 && marker <= 0xef) || marker === 0xfe;
    if (!extra || colour || adobe) keep.push(b.subarray(at, end));
    at = end;
  }
  return null;
}

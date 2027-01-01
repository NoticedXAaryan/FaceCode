'use client';

import { Download } from 'lucide-react';
import { useRef, useState } from 'react';
import type { Photo } from '@/lib/photos';
import { useToast } from '../toast';
import { Button, type ButtonStyle } from '../ui';

type Savable = Pick<Photo, 'id' | 'whole' | 'taken_at'>;
/** Phones hand files over through the share sheet, a few at a time. */
const AT_ONCE = 10;

async function fetchFile(p: Savable): Promise<File> {
  const res = await fetch(`/api/photos/${p.id}/${p.whole ? 'original' : 'view'}`);
  if (!res.ok) throw new Error(`Photo ${p.id} answered ${res.status}`);
  const name = p.taken_at ? p.taken_at.replace(/[-:]/g, '').replace('T', '-') : p.id.slice(0, 8);
  return new File([await res.blob()], `facecode-${name}-${p.id.slice(0, 4)}.jpg`, { type: 'image/jpeg' });
}
const bySheet = () => matchMedia('(pointer: coarse)').matches && !!navigator.canShare?.({ files: [new File([''], 'a.jpg', { type: 'image/jpeg' })] });
function download(file: File) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 20_000);
}

/** Saves one photo or a whole set, full size. */
export function SaveButton({ photos, label, ...style }: { photos: Savable[]; label: string; className?: string } & ButtonStyle) {
  const [from, setFrom] = useState(0);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const files = useRef<File[]>([]);
  const toast = useToast();

  const finish = (next: number) => {
    files.current = [];
    setReady(false);
    setFrom(next < photos.length ? next : 0);
    if (next >= photos.length) toast(photos.length === 1 ? 'Photo saved' : `${photos.length} photos saved`);
  };
  const go = async () => {
    setBusy(true);
    try {
      if (!bySheet()) {
        for (const p of photos) {
          download(await fetchFile(p));
          await new Promise((r) => setTimeout(r, 250)); // Browsers drop downloads that come all at once.
        }
        return finish(photos.length);
      }
      if (!files.current.length) files.current = await Promise.all(photos.slice(from, from + AT_ONCE).map(fetchFile));
      await navigator.share({ files: files.current });
      finish(from + AT_ONCE);
    } catch (e) {
      const name = (e as Error).name;
      // Fetching took so long that the phone wants another tap. The files are here now.
      if (name === 'NotAllowedError' && files.current.length) setReady(true);
      else if (name !== 'AbortError') {
        console.error(e);
        files.current = [];
        toast('That didn’t save. Check your connection and try again.', 'bad');
      }
    } finally {
      setBusy(false);
    }
  };
  const left = photos.length - from;
  return <Button {...style} busy={busy} onClick={go}><Download className="size-5" /> {ready ? 'Ready. Tap to save' : from ? `Save the next ${Math.min(left, AT_ONCE)}` : label}</Button>;
}

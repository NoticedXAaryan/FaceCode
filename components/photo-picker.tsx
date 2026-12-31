'use client';

import { Camera } from 'lucide-react';
import type { Color } from '@/lib/constants';
import { api, useAction } from './client';
import { Avatar, Button, buttonClass } from './ui';

/** Redraws the photo as a 512px square: small, and free of location data. */
async function square(file: File): Promise<Blob> {
  const image = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  canvas.getContext('2d')!.drawImage(image, (image.width - side) / 2, (image.height - side) / 3, side, side, 0, 0, 512, 512);
  return new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Could not encode'))), 'image/jpeg', 0.86));
}

export function PhotoPicker({ person }: { person: { name: string; color: Color; avatar_id: string | null } }) {
  const { run, busy, router, toast } = useAction();
  return (
    <div className="flex items-center gap-4">
      <Avatar person={person} className="size-24 text-3xl" />
      <div className="flex flex-wrap gap-2">
        <label aria-disabled={busy} className={buttonClass({ variant: 'soft', size: 'sm' }, 'relative has-focus-visible:outline-3 has-focus-visible:outline-cobalt aria-disabled:opacity-50')}>
          <Camera className="size-4" aria-hidden="true" /> {busy ? 'Saving…' : person.avatar_id ? 'Change photo' : 'Add a photo'}
          <input
            type="file" accept="image/*" className="sr-only" disabled={busy}
            onChange={async (e) => {
              const input = e.currentTarget;
              const file = input.files?.[0];
              if (!file) return;
              const photo = await square(file).catch(() => null);
              input.value = '';
              if (!photo) return toast('That file couldn’t be opened as a photo.', 'bad');
              if (await run(() => api('PUT', '/api/me/avatar', photo))) router.refresh();
            }}
          />
        </label>
        {person.avatar_id && <Button variant="ghost" size="sm" disabled={busy} onClick={async () => { if (await run(() => api('DELETE', '/api/me/avatar'))) router.refresh(); }}>Remove</Button>}
      </div>
    </div>
  );
}

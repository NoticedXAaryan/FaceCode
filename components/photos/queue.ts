'use client';

import { useSyncExternalStore } from 'react';
import type { Added } from '@/lib/photos';
import { api, ApiError } from '../client';
import { readOriginal, readPhoto, Unreadable, type Reading } from './read';

/** waiting → looking → sending → sent. The full-size file follows on its own. */
export type Item = {
  key: number;
  circleId: string;
  /** Empty until it has been read: a hundred full-size photos on screen is too much for a phone. */
  preview: string;
  state: 'waiting' | 'looking' | 'sending' | 'sent' | 'failed';
  result: Pick<Added, 'id' | 'audience' | 'asking' | 'people' | 'again'> | null;
  /** Whether the full-size picture still has to go. */
  original: 'none' | 'waiting' | 'done' | 'failed';
  error: string | null;
  /** Worth trying again. */
  retry: boolean;
};

// Lives outside React, so moving around the app doesn't stop an upload.
let items: readonly Item[] = [];
const files = new Map<number, File>();
const addresses = new Map<number, string>();
const listeners = new Set<() => void>();
let nextKey = 1;

const set = (key: number, change: Partial<Item>) => {
  items = items.map((i) => (i.key === key ? { ...i, ...change } : i));
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void) => { listeners.add(l); return () => void listeners.delete(l); };
const NONE: readonly Item[] = [];
export const useQueue = () => useSyncExternalStore(subscribe, () => items, () => NONE);
export const isBusy = (i: Item) => i.state === 'waiting' || i.state === 'looking' || i.state === 'sending' || i.original === 'waiting';

const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Sends one file, patiently: phones drop connections all the time. */
async function send(url: string, body: Blob, renew: () => Promise<string>) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { method: 'PUT', body, headers: { 'Content-Type': 'image/jpeg' } }).catch(() => null);
    if (res?.ok) return;
    if (attempt === 4) throw new ApiError(res?.status ?? 0, res ? 'This photo couldn’t be sent.' : 'You seem to be offline.');
    await pause(attempt * 1500);
    if (res?.status === 403) url = await renew(); // The address ran out.
  }
}
const renew = (id: string, size: string) => async () => (await api<{ url: string }>('POST', `/api/photos/${id}`, { send: size })).url;

async function deliver(item: Item, { thumb, view, ...details }: Reading) {
  const { uploads, ...result } = await api<Added>('POST', '/api/photos', { circle_id: item.circleId, ...details });
  if (uploads.view && uploads.thumb) {
    await Promise.all([send(uploads.thumb, thumb, renew(result.id, 'thumb')), send(uploads.view, view, renew(result.id, 'view'))]);
    await api('POST', `/api/photos/${result.id}`, { arrived: 'view' });
  }
  if (uploads.original) addresses.set(item.key, uploads.original); else files.delete(item.key);
  set(item.key, { state: 'sent', result, original: uploads.original ? 'waiting' : 'done' });
}

const fail = (key: number, e: unknown) => {
  if (!(e instanceof ApiError || e instanceof Unreadable)) console.error(e);
  const refused = e instanceof Unreadable || (e instanceof ApiError && [404, 409, 410, 413, 422].includes(e.status));
  if (refused) files.delete(key);
  set(key, { state: 'failed', original: 'none', retry: !refused, error: e instanceof Unreadable ? 'This file can’t be opened here. Try a JPEG or PNG.' : e instanceof ApiError ? e.message : 'Something went wrong with this photo.' });
};

const AT_ONCE = 3;
let looking = false;
let sending = 0;
let sendingOriginals = 0;

/** One photo is read at a time, a few are sent at once, and full-size files wait until everyone has something to look at. */
function work() {
  const next = items.find((i) => i.state === 'waiting');
  if (next && !looking && sending < AT_ONCE) {
    looking = true;
    set(next.key, { state: 'looking' });
    void readPhoto(files.get(next.key)!)
      .then((reading) => {
        sending++;
        set(next.key, { state: 'sending', preview: URL.createObjectURL(reading.thumb) });
        void deliver(next, reading).catch((e) => fail(next.key, e)).finally(() => { sending--; work(); });
      })
      .catch((e) => fail(next.key, e))
      .finally(() => { looking = false; work(); });
  }
  if (!items.some((i) => i.state === 'waiting' || i.state === 'looking' || i.state === 'sending')) {
    const big = items.find((i) => i.original === 'waiting' && addresses.has(i.key));
    if (big && sendingOriginals < 2) {
      const url = addresses.get(big.key)!;
      const id = big.result!.id;
      addresses.delete(big.key);
      sendingOriginals++;
      void readOriginal(files.get(big.key)!)
        .then((body) => send(url, body, renew(id, 'original')))
        .then(() => api('POST', `/api/photos/${id}`, { arrived: 'original' }))
        .then(() => { files.delete(big.key); set(big.key, { original: 'done' }); })
        .catch((e) => {
          // Everyone already has the smaller version, or the photo was taken down. Neither is worth an alarm.
          console.warn('A full-size photo was not sent', e);
          const gone = e instanceof ApiError && e.status === 404;
          if (gone) files.delete(big.key);
          set(big.key, { original: gone ? 'none' : 'failed' });
        })
        .finally(() => { sendingOriginals--; work(); });
      work();
    }
  }
  guard();
}

/** Keeps the screen on, and asks before closing the page, while there's something to lose. */
let lock: WakeLockSentinel | null = null;
const warn = (e: BeforeUnloadEvent) => e.preventDefault();
function guard() {
  const busy = items.some(isBusy);
  removeEventListener('beforeunload', warn);
  if (busy) addEventListener('beforeunload', warn);
  if (busy && !lock && document.visibilityState === 'visible') {
    void navigator.wakeLock?.request('screen').then((l) => {
      lock = l;
      l.addEventListener('release', () => (lock = null));
      if (!items.some(isBusy)) void l.release();
    }).catch(() => {});
  } else if (!busy && lock) void lock.release();
}

export function addFiles(list: Iterable<File>, circleId: string) {
  const fresh = [...list].map((file): Item => {
    const key = nextKey++;
    files.set(key, file);
    return { key, circleId, preview: '', state: 'waiting', result: null, original: 'none', error: null, retry: false };
  });
  items = [...items, ...fresh];
  listeners.forEach((l) => l());
  work();
}
export function retryFailed() {
  for (const i of items) {
    if (!files.has(i.key)) continue;
    if ((i.state === 'failed' && i.retry) || i.original === 'failed') set(i.key, { state: 'waiting', original: 'none', error: null, retry: false });
  }
  work();
}
/** Forgets what's finished, so the next batch starts with a clean page. */
export function clearDone() {
  for (const i of items) if (!isBusy(i)) { if (i.preview) URL.revokeObjectURL(i.preview); files.delete(i.key); }
  items = items.filter(isBusy);
  listeners.forEach((l) => l());
}
/** On signing out. */
export function forgetAll() {
  for (const i of items) if (i.preview) URL.revokeObjectURL(i.preview);
  files.clear();
  addresses.clear();
  items = [];
  listeners.forEach((l) => l());
  guard();
}
/** After the person decides who gets some of them. */
export const settled = (ids: string[], audience: Added['audience']) => {
  for (const i of items) if (i.result && ids.includes(i.result.id)) set(i.key, { result: { ...i.result, audience, asking: false } });
};

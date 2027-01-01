'use client';

/** Pictures of your moments, kept in this browser only. They never go to the server. */
const STORE = 'photos';
const open = () =>
  new Promise<IDBDatabase>((resolve, reject) => {
    const r = indexedDB.open('facecode', 1);
    r.onupgradeneeded = () => r.result.createObjectStore(STORE);
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

async function withStore<T>(mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T | undefined> {
  try {
    const db = await open();
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(STORE, mode);
      const r = work(tx.objectStore(STORE));
      tx.oncomplete = () => resolve(r.result);
      tx.onerror = tx.onabort = () => reject(tx.error);
    }).finally(() => db.close());
  } catch {
    return undefined; // Private browsing or a full disk. The moment itself is safe on the server.
  }
}

export const keepPhoto = (momentId: string, photo: Blob) => withStore('readwrite', (s) => s.put(photo, momentId));
export const getPhoto = (momentId: string) => withStore<Blob | undefined>('readonly', (s) => s.get(momentId));
export const dropPhoto = (momentId: string) => withStore('readwrite', (s) => s.delete(momentId));
/** Clears pictures of moments that no longer exist, such as when everyone else took themselves out. */
export async function dropPhotosExcept(momentIds: string[]) {
  const keys = (await withStore<IDBValidKey[]>('readonly', (s) => s.getAllKeys())) ?? [];
  for (const key of keys) if (!momentIds.includes(String(key))) await dropPhoto(String(key));
}
/** On signing out, so the next person on this device doesn't inherit them. */
export const dropAllPhotos = () => withStore('readwrite', (s) => s.clear());

export async function sharePhoto(photo: Blob): Promise<'shared' | 'saved' | 'cancelled'> {
  const file = new File([photo], 'facecode.jpg', { type: 'image/jpeg' });
  if (navigator.canShare?.({ files: [file] }) && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share({ files: [file] });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 10_000);
  return 'saved';
}

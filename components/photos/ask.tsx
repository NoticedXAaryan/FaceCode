'use client';

import { useState } from 'react';
import { api, useAction } from '../client';
import { firstName, names } from '../moments/dates';
import { Button } from '../ui';
import { settled } from './queue';

export type Asking = { id: string; thumb: string; people: { id: string; name: string }[] };

/** Photos we won't send on our own, because there's someone in them we don't know. */
export function Ask({ photos, me, circle, sorted, onOpen }: { photos: Asking[]; me: string; circle: string; /** False when the person has no face saved, so nothing could be matched. */ sorted: boolean; onOpen?: (id: string) => void }) {
  const { run, router, toast } = useAction();
  const [busy, setBusy] = useState<string | null>(null);
  if (!photos.length) return null;
  const others = (p: Asking) => p.people.filter((x) => x.id !== me);
  const known = photos.filter((p) => others(p).length);
  const who = [...new Map(known.flatMap(others).map((p) => [p.id, firstName(p.name)])).values()];
  const send = async (which: Asking[], audience: 'people' | 'everyone' | 'me', done: string) => {
    setBusy(audience);
    await run(async () => {
      const ids = which.map((p) => p.id);
      await api('PATCH', '/api/photos', { ids, audience });
      settled(ids, audience);
      toast(done);
      router.refresh();
    });
    setBusy(null);
  };
  const n = photos.length;
  return (
    <section className="tone-rose toned grid grid-cols-1 gap-4 rounded-3xl p-5">
      <div>
        <h2 className="text-balance text-2xl font-extrabold leading-tight">{!sorted ? `Who should get ${n === 1 ? 'this one' : `these ${n}`}?` : n === 1 ? 'There’s someone we don’t know in this one' : `${n} photos have someone we don’t know`}</h2>
        <p className="mt-1 text-pretty font-medium">Only you can see {n === 1 ? 'it' : 'them'} for now.{sorted && ' If they join and add their face, they’ll get theirs by themselves.'}</p>
      </div>
      <ul className="flex gap-2 overflow-x-auto">
        {photos.slice(0, 30).map((p) => <li key={p.id} className="shrink-0"><button type="button" disabled={!onOpen} onClick={() => onOpen?.(p.id)} aria-label="Look at this photo"><img src={p.thumb} alt="" className="size-20 rounded-2xl object-cover" /></button></li>)}
      </ul>
      <div className="flex flex-wrap gap-2">
        {who.length > 0 && <Button size="sm" busy={busy === 'people'} disabled={!!busy} className="!bg-coal !text-white" onClick={() => send(known, 'people', 'Sent')}>{who.length <= 3 ? `Send to ${names(who)}` : 'Send to everyone we know in them'}</Button>}
        <Button size="sm" variant={who.length ? 'ghost' : 'primary'} busy={busy === 'everyone'} disabled={!!busy} className={who.length ? '!text-coal hover:!bg-black/10' : '!bg-coal !text-white'} onClick={() => send(photos, 'everyone', `Everyone in ${circle} can see ${n === 1 ? 'it' : 'them'}`)}>Everyone in {circle}</Button>
        <Button size="sm" variant="ghost" busy={busy === 'me'} disabled={!!busy} className="!text-coal hover:!bg-black/10" onClick={() => send(photos, 'me', 'Only you can see them')}>Keep to myself</Button>
      </div>
    </section>
  );
}

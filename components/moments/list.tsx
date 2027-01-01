'use client';

import { Ellipsis, Share2 } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import type { Moment } from '@/lib/moments';
import { api, useAction } from '../client';
import { Confirm } from '../confirm';
import { Sheet } from '../sheet';
import { Avatar, Button } from '../ui';
import { dateNumber, firstName, longDay, monthOf, names, weekday } from './dates';
import { dropPhoto, dropPhotosExcept, getPhoto, sharePhoto } from './photos';

/** The picture, if it was taken on this device. */
function usePhoto(id: string) {
  const [photo, setPhoto] = useState<{ blob: Blob; url: string } | null>(null);
  useEffect(() => {
    let url = '';
    let gone = false;
    void getPhoto(id).then((blob) => {
      if (!blob || gone) return;
      url = URL.createObjectURL(blob);
      setPhoto({ blob, url });
    });
    return () => {
      gone = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [id]);
  return photo;
}
const who = (m: Moment) => { const there = m.people.filter((p) => p.confirmed); return there.length ? names(there.map((p) => firstName(p.name))) : 'Waiting for an answer'; };

/** Somebody says you were there. Nothing counts until you agree. */
function Question({ moment: m }: { moment: Moment }) {
  const { run, busy, router, toast } = useAction();
  const answer = (yes: boolean) => run(async () => {
    await api(yes ? 'PUT' : 'DELETE', `/api/moments/${m.id}`);
    toast(yes ? 'It counts' : 'You’re not in it');
    router.refresh();
  });
  return (
    <li className="tone-rose toned rounded-3xl p-5">
      <p className="text-pretty font-display text-xl font-extrabold leading-tight">Were you with {who(m)} on {longDay(m.day)}?</p>
      {m.caption && <p className="mt-1 font-medium">“{m.caption}”</p>}
      <div className="mt-4 flex gap-2"><Button size="sm" disabled={busy} onClick={() => answer(true)} className="!bg-coal !text-white">I was there</Button><Button size="sm" variant="ghost" disabled={busy} onClick={() => answer(false)} className="!text-coal hover:!bg-black/10">Not me</Button></div>
    </li>
  );
}

function Row({ moment: m }: { moment: Moment }) {
  const [open, setOpen] = useState(false);
  const photo = usePhoto(m.id);
  const { run, router, toast } = useAction();
  const remove = (everyone: boolean) => run(async () => {
    await api('DELETE', `/api/moments/${m.id}${everyone ? '?everyone=1' : ''}`);
    await dropPhoto(m.id);
    setOpen(false);
    router.refresh();
  });
  return (
    <li className="border-b last:border-0">
      <button type="button" onClick={() => setOpen(true)} className="flex w-full items-center gap-4 px-4 py-3.5 text-left transition-colors hover:bg-sunk/50">
        {photo ? <img src={photo.url} alt="" className="size-16 shrink-0 rounded-2xl object-cover" /> : <span className="grid size-16 shrink-0 place-content-center rounded-2xl bg-sunk text-center font-display leading-none"><span className="text-xs font-semibold text-muted">{weekday(m.day)}</span><span className="mt-1 text-2xl font-extrabold">{dateNumber(m.day)}</span></span>}
        <span className="min-w-0 flex-1">
          <span className="block truncate font-display text-lg font-bold leading-tight">{m.caption || who(m)}</span>
          <span className="block truncate text-sm text-muted">{[m.caption && who(m), photo && `${weekday(m.day)} ${dateNumber(m.day)}`, m.circle].filter(Boolean).join(' · ')}</span>
        </span>
        <Ellipsis className="size-5 shrink-0 text-muted" aria-hidden="true" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title={longDay(m.day)}>
        <div className="grid gap-4">
          {photo && <img src={photo.url} alt={`Selfie with ${who(m)}`} className="max-h-[50dvh] justify-self-center rounded-2xl" />}
          {m.caption && <p className="text-lg">{m.caption}</p>}
          <ul className="grid gap-2">{m.people.map((p) => <li key={p.id}><Link href={`/u/${p.username}`} className="flex items-center gap-3 rounded-2xl font-semibold"><Avatar person={p} className="size-10 text-sm" />{p.name}{!p.confirmed && <span className="font-normal text-muted">hasn’t answered yet</span>}</Link></li>)}</ul>
          <div className="flex flex-wrap gap-2 border-t pt-4">
            {photo && <Button size="sm" variant="soft" onClick={async () => { if ((await sharePhoto(photo.blob)) === 'saved') toast('Picture saved'); }}><Share2 className="size-4" /> Share the picture</Button>}
            {m.mine ? <Confirm size="sm" trigger="Delete for everyone" title="Delete this moment?" action="Delete for everyone" onConfirm={() => remove(true)}>That day together will no longer count for anyone in it.</Confirm>
              : <Confirm size="sm" trigger="Take me out" title="Take yourself out?" action="Take me out" onConfirm={() => remove(false)}>It won’t count for you any more, and the others won’t see you in it.</Confirm>}
          </div>
        </div>
      </Sheet>
    </li>
  );
}

export function MomentList({ moments, months }: { moments: Moment[]; /** Groups them under month headings. */ months?: boolean }) {
  // The full page knows every moment you have, unless it was cut short.
  const all = months && moments.length < 300 ? moments.map((m) => m.id).join() : null;
  useEffect(() => { if (all !== null) void dropPhotosExcept(all.split(',')); }, [all]);
  const asked = moments.filter((m) => !m.confirmed);
  const groups = new Map<string, Moment[]>();
  for (const m of moments.filter((x) => x.confirmed)) {
    const key = months ? monthOf(m.day) : '';
    groups.set(key, [...(groups.get(key) ?? []), m]);
  }
  return (
    <div className="grid gap-4">
      {asked.length > 0 && <ul className="grid gap-3">{asked.map((m) => <Question key={m.id} moment={m} />)}</ul>}
      {[...groups].map(([month, list]) => (
        <section key={month}>
          {month && <h2 className="mb-3 mt-2 text-xl font-extrabold">{month}</h2>}
          <ul className="overflow-hidden rounded-3xl bg-card">{list.map((m) => <Row key={m.id} moment={m} />)}</ul>
        </section>
      ))}
    </div>
  );
}

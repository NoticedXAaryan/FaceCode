'use client';

import { Check, Plus, Share2 } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import type { Color } from '@/lib/constants';
import type { Companion } from '@/lib/moments';
import type { Person } from '@/lib/people';
import { api, useAction } from '../client';
import type { Box } from '../face/engine';
import { Avatar, Button, Field, Spinner } from '../ui';
import { firstName, fullDate, localToday, names, nth } from './dates';
import { keepPhoto, sharePhoto } from './photos';
import { drawPicture } from './picture';

export type ShotFace = { box: Box; numbers: number[]; you: boolean; people: Pick<Person, 'id' | 'name' | 'color'>[] };
export type Shot = { photo: HTMLCanvasElement; /** null while still looking. */ faces: ShotFace[] | null };
export type CircleChoice = { id: string; name: string; emoji: string };
type Saved = { id: string; waiting: number; counted: { name: string; days: number }[] };

const togetherness = ({ name, days }: Saved['counted'][number]) => (days === 1 ? <>Your first day with <b>{firstName(name)}</b></> : <>Your {nth(days)} day with <b>{firstName(name)}</b></>);

/** After the shutter: who was there, then count it. */
export function Review({ shot, me, circles, companions, startCircle, onRetake }: { shot: Shot & { faces: ShotFace[] }; me: { name: string; color: Color }; circles: CircleChoice[]; companions: Companion[]; startCircle: string | null; onRetake: () => void }) {
  const sure = useMemo(() => shot.faces.filter((f) => f.people.length === 1).map((f) => f.people[0]!.id), [shot]);
  const maybe = useMemo(() => new Set(shot.faces.filter((f) => f.people.length > 1).flatMap((f) => f.people.map((p) => p.id))), [shot]);
  const [picked, setPicked] = useState(() => new Set(sure));
  const [circle, setCircle] = useState(() => {
    const size = (id: string) => companions.filter((p) => sure.includes(p.id) && p.circles.includes(id)).length + (id === startCircle ? 0.5 : 0);
    return [...circles].sort((a, b) => size(b.id) - size(a.id))[0]!.id;
  });
  const [caption, setCaption] = useState('');
  const [adding, setAdding] = useState(sure.length === 0);
  const [picture, setPicture] = useState<{ blob: Blob; url: string } | null>(null);
  const [saved, setSaved] = useState<Saved | null>(null);
  const { run, busy, router, toast } = useAction();

  const here = companions.filter((p) => p.circles.includes(circle));
  const chosen = here.filter((p) => picked.has(p.id));
  const others = here.filter((p) => !picked.has(p.id)).sort((a, b) => Number(maybe.has(b.id)) - Number(maybe.has(a.id)));
  const leftOut = companions.filter((p) => picked.has(p.id) && !p.circles.includes(circle));
  const circleName = circles.find((c) => c.id === circle)!.name;
  const seen = new Set(shot.faces.flatMap((f) => f.people.map((p) => p.id)));
  const toggle = (id: string) => setPicked((now) => { const next = new Set(now); if (!next.delete(id)) next.add(id); return next; });

  // What you see is exactly what you can share.
  const left = caption.trim() || circleName;
  const tagged = chosen.map((p) => p.id).join();
  useEffect(() => {
    let stale = false;
    const timer = setTimeout(async () => {
      const ids = tagged.split(',');
      const tags = shot.faces.flatMap((f) => {
        const who = f.you ? me : f.people.find((p) => ids.includes(p.id));
        return who ? [{ box: f.box, name: firstName(who.name), color: who.color }] : [];
      });
      const blob = await drawPicture(shot.photo, tags, { left, right: fullDate(localToday()) });
      if (!stale) setPicture({ blob, url: URL.createObjectURL(blob) });
    }, 120);
    return () => { stale = true; clearTimeout(timer); };
  }, [shot, me, tagged, left]);
  useEffect(() => () => { if (picture) URL.revokeObjectURL(picture.url); }, [picture]);

  const save = () => run(async () => {
    const result = await api<Saved>('POST', '/api/moments', { circle_id: circle, people: chosen.map((p) => p.id), faces: shot.faces.map((f) => f.numbers), day: localToday(), caption });
    if (picture) await keepPhoto(result.id, picture.blob);
    navigator.vibrate?.(40);
    setSaved(result);
  });

  const image = picture ? <img src={picture.url} alt={`Your selfie${chosen.length ? ` with ${names(chosen.map((p) => firstName(p.name)))}` : ''}`} className="max-h-[52dvh] w-auto max-w-full rounded-3xl" /> : <div className="grid h-64 w-full place-items-center rounded-3xl bg-sunk"><Spinner /></div>;
  return (
    <div className="fixed inset-0 z-30 overflow-y-auto overscroll-contain bg-bg text-ink lg:left-64">
      <div className="mx-auto grid max-w-md gap-5 px-4 pb-[calc(env(safe-area-inset-bottom)+2rem)] pt-[calc(env(safe-area-inset-top)+1.25rem)]">
        {saved ? (
          <>
            <div className="flex animate-slap justify-center">{image}</div>
            <div className="text-center">
              <h1 className="text-5xl font-extrabold tracking-tight">{saved.counted.length ? 'It counts.' : 'Saved.'}</h1>
              <ul className="mt-2 text-lg">{saved.counted.slice(0, 4).map((c) => <li key={c.name}>{togetherness(c)}</li>)}</ul>
              {saved.waiting > 0 && <p className="mt-2 text-pretty text-muted">{saved.waiting === 1 ? 'We’ve asked the person you added. Their day counts once they say yes.' : `We’ve asked the ${saved.waiting} people you added. Their days count once they say yes.`}</p>}
            </div>
            <div className="grid gap-2">
              {picture && <Button onClick={async () => { if ((await sharePhoto(picture.blob)) === 'saved') toast('Picture saved'); }}><Share2 className="size-5" /> Share the picture</Button>}
              <Button variant="soft" onClick={() => { router.push('/circles'); router.refresh(); }}>Done</Button>
            </div>
            <p className="text-center text-sm text-muted">The picture is only on this device. We never receive it.</p>
          </>
        ) : (
          <>
            <div className="flex justify-center">{image}</div>
            <section aria-labelledby="who" className="grid gap-3">
              <div>
                <h1 id="who" className="text-3xl font-extrabold tracking-tight">Who was there?</h1>
                {maybe.size > 0 && <p className="mt-1 text-muted">Someone was too close to call. Pick them below.</p>}
                {sure.length === 0 && maybe.size === 0 && <p className="mt-1 text-pretty text-muted">{shot.faces.some((f) => !f.you) ? 'No one we can name here. Add them yourself and we’ll ask them to confirm.' : 'We couldn’t see anyone else clearly. Add people yourself, or take it again.'}</p>}
              </div>
              {chosen.length > 0 && (
                <ul className="overflow-hidden rounded-3xl bg-card">
                  {chosen.map((p) => (
                    <li key={p.id} className="border-b last:border-0">
                      <label className="relative flex min-h-16 cursor-pointer items-center gap-3.5 px-4 py-2.5">
                        <Avatar person={p} />
                        <span className="min-w-0 flex-1"><span className="block truncate font-display text-lg font-bold">{p.name}</span>{!seen.has(p.id) && <span className="block text-sm text-muted">We’ll ask them first</span>}</span>
                        <input type="checkbox" checked onChange={() => toggle(p.id)} className="peer sr-only" />
                        <span aria-hidden="true" className="tone-leaf toned grid size-8 place-items-center rounded-full peer-focus-visible:outline-3 peer-focus-visible:outline-cobalt"><Check className="size-5" strokeWidth={3.5} /></span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}
              {leftOut.length > 0 && <p className="text-sm text-muted">{names(leftOut.map((p) => firstName(p.name)))} {leftOut.length === 1 ? 'isn’t' : 'aren’t'} in {circleName}, so this won’t count for them.</p>}
              {others.length > 0 && (adding ? (
                <ul aria-label="Add someone" className="flex flex-wrap gap-2">
                  {others.map((p) => <li key={p.id}><button type="button" onClick={() => toggle(p.id)} className={`flex items-center gap-2 rounded-full py-1 pl-1 pr-4 font-semibold transition-colors ${maybe.has(p.id) ? 'tone-sun toned' : 'bg-card hover:bg-sunk'}`}><Avatar person={p} className="size-9 text-xs" /><span className="sr-only">Add </span>{p.name}</button></li>)}
                </ul>
              ) : <Button variant="soft" size="sm" className="justify-self-start" onClick={() => setAdding(true)}><Plus className="size-5" /> Add someone</Button>)}
            </section>
            {circles.length > 1 && (
              <fieldset>
                <legend className="mb-2 font-semibold">Which circle?</legend>
                <div className="flex flex-wrap gap-2">
                  {circles.map((c) => <label key={c.id} className="relative cursor-pointer rounded-full bg-card px-4 py-2.5 font-semibold has-checked:bg-ink has-checked:text-bg has-focus-visible:outline-3 has-focus-visible:outline-cobalt"><input type="radio" name="circle" className="sr-only" checked={circle === c.id} onChange={() => setCircle(c.id)} />{c.emoji} {c.name}</label>)}
                </div>
              </fieldset>
            )}
            <Field name="caption" label="What are you up to? (optional)" placeholder="Sunday roast, round two" maxLength={80} value={caption} onChange={(e) => setCaption(e.target.value)} />
            <div className="grid gap-2">
              <Button busy={busy} disabled={!chosen.length} onClick={save} className="h-14 text-lg">{chosen.length ? 'Count it' : 'Add at least one person'}</Button>
              <Button variant="ghost" disabled={busy} onClick={onRetake}>Take it again</Button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

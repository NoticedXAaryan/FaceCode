'use client';

import { Camera, Check, CircleAlert, ImagePlus, Lock, RotateCcw, Users } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { PhotoRules } from '@/lib/circles';
import { firstName, names } from '../moments/dates';
import { Button, ButtonLink, buttonClass, Spinner } from '../ui';
import { useRouter } from 'next/navigation';
import { Ask } from './ask';
import { addFiles, clearDone, isBusy, retryFailed, useQueue, type Item } from './queue';

export type AddCircle = { id: string; name: string; emoji: string; people: number; sorts: boolean } & PhotoRules;

const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
/** What became of one photo, in a word or two. */
function outcome(i: Item, me: string): string {
  if (i.state === 'failed') return i.error ?? 'Didn’t go';
  if (i.state !== 'sent') return i.state === 'sending' ? 'Sending' : i.state === 'looking' ? 'Finding faces' : 'Waiting';
  const r = i.result!;
  if (r.asking) return 'Up to you';
  if (r.audience === 'everyone') return 'Everyone';
  const others = r.people.filter((p) => p.id !== me).map((p) => firstName(p.name));
  return r.audience === 'me' || !others.length ? 'Just you' : others.length > 2 ? `${others[0]} and ${others.length - 1} more` : names(others);
}

export function AddPhotos({ me, circles, start, hasFace }: { me: string; circles: AddCircle[]; start: string | null; hasFace: boolean }) {
  const items = useQueue();
  const [chosen, setChosen] = useState(start && circles.some((c) => c.id === start) ? start : circles[0]!.id);
  // While a batch is showing, its circle is the one being talked about.
  const active = items.length ? items[items.length - 1]!.circleId : chosen;
  const circle = circles.find((c) => c.id === active) ?? circles[0]!;
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();

  const looking = items.filter((i) => i.state !== 'sent' && i.state !== 'failed').length;
  const big = items.filter((i) => i.original === 'waiting').length;
  const sent = items.filter((i) => i.state === 'sent');
  const again = items.filter((i) => i.retry || i.original === 'failed').length;
  const failed = items.filter((i) => i.state === 'failed').length;
  const toPeople = sent.filter((i) => i.result!.audience === 'people').length;
  const toAll = sent.filter((i) => i.result!.audience === 'everyone').length;
  const asking = sent.filter((i) => i.result!.asking);
  const done = items.length > 0 && !looking;

  // Pages seen earlier don't know about these photos yet.
  useEffect(() => { if (done) router.refresh(); }, [done, router]);

  const pick = <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" multiple className="sr-only" aria-label="Choose photos" onChange={(e) => { const list = e.target.files; if (list?.length) addFiles(list, circle.id); e.target.value = ''; }} />;

  if (!items.length) {
    return (
      <div className="grid grid-cols-1 gap-6">
        {circles.length > 1 && (
          <fieldset>
            <legend className="mb-2 font-semibold">Share them with</legend>
            <div className="flex flex-wrap gap-2">
              {circles.map((c) => <label key={c.id} className="relative cursor-pointer rounded-full bg-card px-4 py-2.5 font-semibold has-checked:bg-ink has-checked:text-bg has-focus-visible:outline-3 has-focus-visible:outline-cobalt"><input type="radio" name="circle" className="sr-only" checked={chosen === c.id} onChange={() => setChosen(c.id)} />{c.emoji} {c.name}</label>)}
            </div>
          </fieldset>
        )}
        <label className="tone-sun toned grid min-h-64 cursor-pointer place-content-center justify-items-center gap-3 rounded-[2rem] p-6 text-center transition active:scale-[0.99] has-focus-visible:outline-3 has-focus-visible:outline-cobalt">
          {pick}
          <ImagePlus className="size-14" strokeWidth={1.75} aria-hidden="true" />
          <span className="font-display text-3xl font-extrabold leading-none">Choose photos</span>
          <span className="max-w-60 text-pretty font-medium">Take as many as you like. They go to {circle.name} as soon as you pick them.</span>
        </label>
        <ul className="grid gap-3 rounded-3xl bg-card p-5">
          {[
            [Check, circle.photos_people === 'everyone' ? `Photos of people go to everyone in ${circle.name}.` : 'Photos of people go to whoever’s in them.'],
            [Users, circle.photos_empty === 'everyone' ? 'Food, views and decorations go to everyone.' : 'Photos with nobody in them stay with you until you share them.'],
            [Lock, circle.photos_unknown === 'ask' ? 'If there’s someone we don’t know, we ask you first.' : 'If there’s someone we don’t know, it still goes to the people we do.'],
          ].map(([Icon, text]) => { const I = Icon as typeof Check; return <li key={text as string} className="flex gap-3"><I className="mt-0.5 size-5 shrink-0" aria-hidden="true" /><span>{text as string}</span></li>; })}
        </ul>
        {!circle.sorts && (
          <div className="rounded-3xl bg-card p-5">
            <p className="font-display text-lg font-bold">{hasFace ? `Recognition is off for you in ${circle.name}` : 'Your photos can’t sort themselves yet'}</p>
            <p className="mt-1 text-pretty text-muted">{hasFace ? 'Turn it on in the circle and your photos will find the people in them. Until then, you choose who gets each one.' : 'Finding people works both ways, so add your own face first. Until then, you choose who gets each photo.'}</p>
            <ButtonLink size="sm" variant="soft" className="mt-3" href={hasFace ? `/circles/${circle.id}` : `/me/face?next=${encodeURIComponent(`/add?circle=${circle.id}`)}`}>{hasFace ? 'Open the circle' : 'Add my face'}</ButtonLink>
          </div>
        )}
        <ButtonLink href={`/scan?circle=${circle.id}`} variant="soft"><Camera className="size-5" /> Take a selfie together instead</ButtonLink>
        <p className="text-pretty text-center text-sm text-muted">Everything is deleted after 30 days, so save what you love. We take out where a photo was taken before it’s sent.</p>
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-5">
      <section className="tone-sun toned rounded-[2rem] p-5" aria-live="polite">
        <h2 className="text-balance text-3xl font-extrabold leading-none tracking-tight">{looking ? `Sharing ${count(items.length, 'photo')}…` : sent.length ? `${count(sent.length, 'photo')} shared` : 'Nothing was shared'}</h2>
        <div role="progressbar" aria-label="Photos shared" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={items.length - looking} className="mt-4 h-3 overflow-hidden rounded-full bg-black/12"><div className="h-full rounded-full bg-coal transition-[width] duration-500" style={{ width: `${((items.length - looking) / items.length) * 100}%` }} /></div>
        <ul className="mt-4 grid gap-1 font-medium empty:hidden">
          {toPeople > 0 && <li>{toPeople} to the people in them</li>}
          {toAll > 0 && <li>{toAll} to everyone in {circle.name}</li>}
          {looking > 0 && <li>The first one takes a few seconds while we get ready.</li>}
          {!looking && big > 0 && <li className="flex items-center gap-2"><Spinner className="size-4" /> Everyone has them. Now sending {big} in full size. Keep the app open.</li>}
          {done && !big && !failed && !asking.length && <li>All done. You can close this.</li>}
        </ul>
      </section>
      {!looking && <Ask me={me} circle={circle.name} sorted={circle.sorts} photos={asking.map((i) => ({ id: i.result!.id, thumb: i.preview, people: i.result!.people }))} />}
      {again > 0 && <Button variant="soft" onClick={retryFailed}><RotateCcw className="size-5" /> Try {count(again, 'photo')} again</Button>}
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {items.map((i) => (
          <li key={i.key} className="min-w-0">
            <div className="relative aspect-square overflow-hidden rounded-2xl bg-sunk">
              {i.preview && <img src={i.preview} alt="" className={`size-full object-cover transition-opacity ${i.state === 'sent' ? '' : 'opacity-50'}`} />}
              {i.state !== 'sent' && <span className="absolute inset-0 grid place-items-center">{i.state === 'failed' ? <CircleAlert className="size-8 text-danger" aria-hidden="true" /> : i.state !== 'waiting' && <Spinner className="size-6" />}</span>}
            </div>
            <p className={`mt-1 truncate px-1 text-sm font-semibold ${i.state === 'failed' ? 'whitespace-normal text-danger' : i.state === 'sent' ? '' : 'text-muted'}`}>{outcome(i, me)}</p>
          </li>
        ))}
      </ul>
      <div className="grid gap-2">
        {done && <ButtonLink href={`/circles/${circle.id}/photos?tab=added`}>See them in {circle.name}</ButtonLink>}
        <label className={buttonClass({ variant: 'soft' }, 'relative cursor-pointer has-focus-visible:outline-3 has-focus-visible:outline-cobalt')}>{pick}<ImagePlus className="size-5" /> Add more</label>
        {!items.some(isBusy) && <Button variant="ghost" onClick={clearDone}>Start again</Button>}
      </div>
    </div>
  );
}

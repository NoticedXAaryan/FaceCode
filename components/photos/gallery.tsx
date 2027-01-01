'use client';

import { ChevronLeft, ChevronRight, Ellipsis, Sparkles, X } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { Companion } from '@/lib/moments';
import type { Audience, Photo } from '@/lib/photos';
import { picks } from '@/lib/picks';
import { api, useAction } from '../client';
import { Confirm } from '../confirm';
import { firstName, longDay, monthOf, names } from '../moments/dates';
import { Sheet } from '../sheet';
import { Avatar, Button } from '../ui';
import { Ask } from './ask';
import { SaveButton } from './save';

const day = (p: Photo) => p.taken_at?.slice(0, 10) ?? null;
const describe = (p: Photo) => {
  const who = p.people.map((x) => firstName(x.name));
  return `Photo${who.length ? ` of ${names(who)}` : ''}${day(p) ? `, ${longDay(day(p)!)}` : ''}`;
};

/** A wall of photos, with the best ones on top and anything that needs an answer before that. */
export function Gallery({ photos, me, companions, showCircle, pickable, sorted }: { photos: Photo[]; me: string; companions: Companion[]; showCircle?: boolean; pickable?: boolean; sorted: boolean }) {
  const [open, setOpen] = useState<{ id: string; among: string[] } | null>(null);
  const router = useRouter();

  // New photos appear by themselves while you're looking.
  const watching = !open;
  useEffect(() => {
    if (!watching) return;
    const timer = setInterval(() => document.visibilityState === 'visible' && router.refresh(), 12_000);
    return () => clearInterval(timer);
  }, [watching, router]);

  const asking = photos.filter((p) => p.asking);
  const rest = photos.filter((p) => !p.asking);
  const best = useMemo(() => (pickable && photos.length > 4 ? picks(photos, Math.min(6, Math.ceil(photos.length / 3))) : []), [photos, pickable]);
  const byId = useMemo(() => new Map(photos.map((p) => [p.id, p])), [photos]);
  const days = [...Map.groupBy(rest, (p) => day(p) ?? '')];
  const show = (id: string, among: Photo[]) => setOpen({ id, among: among.map((p) => p.id) });
  const circles = [...Map.groupBy(asking, (p) => p.circle)];

  return (
    <div className="grid grid-cols-1 gap-7">
      {circles.map(([circle, list]) => <Ask key={circle} photos={list} me={me} circle={circle} sorted={sorted} onOpen={(id) => show(id, list)} />)}
      {best.length > 0 && (
        <section>
          <h2 className="flex items-center gap-2 text-xl font-extrabold"><Sparkles className="size-5" aria-hidden="true" /> Good ones to post</h2>
          <ul className="-mx-4 mt-3 flex snap-x scroll-px-4 gap-3 overflow-x-auto px-4 pb-1 sm:mx-0 sm:scroll-px-0 sm:px-0">
            {best.map(({ id, why }) => {
              const p = byId.get(id)!;
              return (
                <li key={id} className="w-44 shrink-0 snap-start">
                  <button type="button" onClick={() => show(id, best.map((b) => byId.get(b.id)!))} className="block w-full text-left">
                    <img src={p.thumb} alt={describe(p)} className="aspect-[4/5] w-full rounded-3xl bg-sunk object-cover" />
                    <span className="mt-1.5 block px-1 text-sm font-semibold">{why}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}
      {days.map(([when, list]) => (
        <section key={when}>
          <h2 className={when || days.length > 1 ? 'mb-3 text-xl font-extrabold' : 'sr-only'}>{when ? <>{longDay(when)} {when.slice(0, 4) !== String(new Date().getFullYear()) && <span className="text-muted">{monthOf(when).slice(-4)}</span>}</> : 'No date'}</h2>
          <ul className="grid grid-cols-3 gap-1.5 sm:grid-cols-4">
            {list.map((p) => (
              <li key={p.id} className="relative">
                <button type="button" onClick={() => show(p.id, rest)} className="block w-full"><img src={p.thumb} alt={describe(p)} loading="lazy" className="aspect-square w-full rounded-2xl bg-sunk object-cover" /></button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      <Viewer photos={(open?.among ?? []).flatMap((id) => byId.get(id) ?? [])} id={open?.id ?? null} me={me} companions={companions} showCircle={!!showCircle} onMove={(id) => setOpen((o) => o && { ...o, id })} onClose={() => setOpen(null)} />
    </div>
  );
}

function Viewer({ photos, id, me, companions, showCircle, onMove, onClose }: { photos: Photo[]; id: string | null; me: string; companions: Companion[]; showCircle: boolean; onMove: (id: string) => void; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [more, setMore] = useState(false);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const at = photos.findIndex((p) => p.id === id);
  const photo = photos[at];
  const isOpen = !!photo;
  useEffect(() => {
    const dialog = ref.current;
    if (isOpen && dialog && !dialog.open) dialog.showModal();
    if (!isOpen) dialog?.close();
  }, [isOpen]);
  // The photo went away while it was open.
  useEffect(() => { if (id && !isOpen) onClose(); }, [id, isOpen, onClose]);
  const move = useCallback((by: number) => { const next = photos[at + by]; if (next) onMove(next.id); }, [photos, at, onMove]);

  return (
    <dialog
      ref={ref} aria-label="Photo" onClose={(e) => e.target === e.currentTarget && onClose()}
      onKeyDown={(e) => { if (more) return; if (e.key === 'ArrowRight') move(1); if (e.key === 'ArrowLeft') move(-1); }}
      className="m-0 h-dvh max-h-none w-full max-w-none bg-coal p-0 text-white backdrop:bg-coal"
    >
      {photo && (
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-[calc(env(safe-area-inset-top)+0.75rem)]">
            <button type="button" onClick={onClose} aria-label="Close" className="grid size-12 shrink-0 place-items-center rounded-full bg-white/12"><X className="size-5" /></button>
            <p className="min-w-0 truncate text-center font-semibold">{photo.mine ? 'Added by you' : `Added by ${firstName(photo.by.name)}`}{showCircle && ` in ${photo.circle}`}</p>
            <button type="button" onClick={() => setMore(true)} aria-label="More about this photo" className="grid size-12 shrink-0 place-items-center rounded-full bg-white/12"><Ellipsis className="size-5" /></button>
          </div>
          <div
            className="relative min-h-0 flex-1 touch-pan-y"
            onTouchStart={(e) => { const t = e.touches[0]!; touch.current = e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null; }}
            onTouchEnd={(e) => {
              const from = touch.current; const t = e.changedTouches[0]!;
              if (from && Math.abs(t.clientX - from.x) > 50 && Math.abs(t.clientX - from.x) > 1.5 * Math.abs(t.clientY - from.y)) move(t.clientX < from.x ? 1 : -1);
            }}
          >
            {/* The small one shows at once, and the sharp one lands on top of it. */}
            <img key={`${photo.id}-thumb`} src={photo.thumb} alt="" className="absolute inset-0 size-full object-contain" />
            <img key={photo.id} src={`/api/photos/${photo.id}/view`} alt={describe(photo)} className="absolute inset-0 size-full object-contain" />
            {at > 0 && <button type="button" onClick={() => move(-1)} aria-label="Previous photo" className="absolute left-3 top-1/2 hidden size-12 -translate-y-1/2 place-items-center rounded-full bg-black/50 sm:grid"><ChevronLeft className="size-6" /></button>}
            {at < photos.length - 1 && <button type="button" onClick={() => move(1)} aria-label="Next photo" className="absolute right-3 top-1/2 hidden size-12 -translate-y-1/2 place-items-center rounded-full bg-black/50 sm:grid"><ChevronRight className="size-6" /></button>}
          </div>
          <div className="mx-auto flex w-full max-w-2xl items-center justify-between gap-4 px-4 pb-[calc(env(safe-area-inset-bottom)+1rem)] pt-4">
            <div className="min-w-0">
              {photo.people.length > 0 ? (
                <button type="button" onClick={() => setMore(true)} className="flex min-w-0 max-w-full items-center gap-3 text-left">
                  <span className="flex shrink-0 -space-x-3">{photo.people.slice(0, 4).map((p) => <Avatar key={p.id} person={p} className="size-10 text-xs outline-2 outline-coal" />)}</span>
                  <span className="min-w-0 truncate font-semibold">{names(photo.people.slice(0, 3).map((p) => (p.id === me ? 'You' : firstName(p.name))))}{photo.people.length > 3 && ` +${photo.people.length - 3}`}</span>
                </button>
              ) : <p className="font-semibold text-white/70">{day(photo) ? longDay(day(photo)!) : photo.circle}</p>}
            </div>
            <SaveButton key={photo.id} photos={[photo]} label="Save" className="!bg-sun !text-coal" />
          </div>
          <Sheet open={more} onClose={() => setMore(false)} title="This photo"><Details key={photo.id} photo={photo} me={me} companions={companions} done={() => setMore(false)} /></Sheet>
        </div>
      )}
    </dialog>
  );
}

const AUDIENCES: [Audience, string, string][] = [['people', 'People in it', 'Only whoever’s named below'], ['everyone', 'Everyone in the circle', ''], ['me', 'Just me', 'Nobody else can see it']];

function Details({ photo: p, me, companions, done }: { photo: Photo; me: string; companions: Companion[]; done: () => void }) {
  const { run, busy, router, toast } = useAction();
  const [adding, setAdding] = useState(false);
  const [who, setWho] = useState(p.asking ? null : p.audience);
  const act = (work: () => Promise<unknown>, said: string, close = false) => run(async () => {
    await work();
    toast(said);
    if (close) done();
    router.refresh();
  });
  const others = companions.filter((c) => c.circles.includes(p.circle_id) && !p.people.some((x) => x.id === c.id));
  return (
    <div className="grid gap-5">
      <p className="text-muted">{[day(p) && longDay(day(p)!), `Added by ${p.mine ? 'you' : p.by.name}`, p.days_left <= 1 ? 'Deleted tomorrow' : `Deleted in ${p.days_left} days`].filter(Boolean).join(' · ')}</p>
      {p.mine ? (
        <fieldset disabled={busy}>
          <legend className="mb-2 font-semibold">Who gets it</legend>
          {p.asking && <p className="mb-2 text-sm text-muted">There’s someone in it we don’t know, so it’s waiting for you.</p>}
          <div className="grid gap-2">
            {AUDIENCES.map(([value, label, hint]) => (
              <label key={value} className="relative flex cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 has-checked:border-ink has-focus-visible:outline-3 has-focus-visible:outline-cobalt">
                <input type="radio" name="audience" className="size-5 accent-current" checked={who === value} onChange={async () => { setWho(value); if (!(await act(() => api('PATCH', '/api/photos', { ids: [p.id], audience: value }), 'Changed'))) setWho(who); }} />
                <span><span className="block font-semibold">{value === 'everyone' ? `Everyone in ${p.circle}` : label}</span>{hint && <span className="block text-sm text-muted">{hint}</span>}</span>
              </label>
            ))}
          </div>
        </fieldset>
      ) : <p>{p.audience === 'everyone' ? `Everyone in ${p.circle} can see it.` : 'Only the people in it can see it, and whoever added it.'}</p>}
      {(p.people.length > 0 || p.mine) && (
        <div>
          <h3 className="mb-2 font-semibold">In it</h3>
          <ul className="grid gap-2">
            {p.people.map((x) => (
              <li key={x.id} className="flex items-center gap-3">
                <Link href={x.id === me ? '/me' : `/u/${x.username}`} className="flex min-w-0 flex-1 items-center gap-3 font-semibold"><Avatar person={x} className="size-10 text-sm" /><span className="truncate">{x.id === me ? 'You' : x.name}</span></Link>
                {x.id === me && !p.mine && <Button size="sm" variant="ghost" disabled={busy} onClick={() => act(() => api('DELETE', `/api/photos/${p.id}?me=1`), 'Thanks. We won’t match you to it again', true)}>Not me</Button>}
                {p.mine && <Button size="sm" variant="ghost" disabled={busy} onClick={() => act(() => api('DELETE', `/api/photos/${p.id}/people/${x.id}`), 'Removed')}>Remove<span className="sr-only"> {x.name}</span></Button>}
              </li>
            ))}
          </ul>
          {p.mine && p.unknown > 0 && <p className="mt-2 text-sm text-muted">{p.unknown === 1 ? 'And one person we don’t know.' : `And ${p.unknown} people we don’t know.`}</p>}
          {p.mine && others.length > 0 && (adding ? (
            <ul aria-label="Add someone" className="mt-3 flex flex-wrap gap-2">
              {others.map((c) => <li key={c.id}><button type="button" disabled={busy} onClick={() => act(() => api('PUT', `/api/photos/${p.id}/people/${c.id}`), `${firstName(c.name)} is in it`)} className="flex items-center gap-2 rounded-full bg-sunk py-1 pl-1 pr-4 font-semibold"><Avatar person={c} className="size-9 text-xs" /><span className="sr-only">Add </span>{c.name}</button></li>)}
            </ul>
          ) : <Button size="sm" variant="soft" className="mt-3" onClick={() => setAdding(true)}>Add someone we missed</Button>)}
        </div>
      )}
      {p.removable && (
        <div className="border-t pt-4">
          <Confirm size="sm" trigger={p.mine ? 'Delete for everyone' : 'Take it down'} title={p.mine ? 'Delete this photo?' : 'Take this photo down?'} action={p.mine ? 'Delete for everyone' : 'Take it down'} onConfirm={() => act(() => api('DELETE', `/api/photos/${p.id}`), p.mine ? 'Deleted' : 'It’s gone', true)}>
            {p.mine ? 'It disappears for everyone who has it here. Copies people saved stay with them.' : `It’s deleted for everyone, and the same photo can’t be added to ${p.circle} again. Copies people saved stay with them.`}
          </Confirm>
        </div>
      )}
    </div>
  );
}

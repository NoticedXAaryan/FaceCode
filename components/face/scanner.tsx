'use client';

import { SwitchCamera, X } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_FACES, type Color } from '@/lib/constants';
import type { Companion } from '@/lib/moments';
import type { Card, CircleRef, Person } from '@/lib/people';
import { api, ApiError, useAction } from '../client';
import { Review, type CircleChoice, type Shot, type ShotFace } from '../moments/review';
import { PersonCard } from '../person-card';
import { Sheet } from '../sheet';
import { Avatar, buttonClass, Spinner } from '../ui';
import { grab, loadEngine, type Box, type Engine } from './engine';
import { CAMERA_HELP, useCamera } from './use-camera';

type Found = Person & { circles: CircleRef[] };
type Result = { you: boolean; people: Found[] };
export type Mode = 'selfie' | 'names';
type Track = {
  id: number;
  box: Box;
  seenAt: number;
  /** Empty: not known yet. One: recognised. More: too close to call. */
  people: Found[];
  you: boolean;
  /** The numbers behind the last answer. */
  numbers: number[];
  misses: number;
  askAt: number;
};
type View = { tracks: Track[]; width: number; height: number };

const FORGET_AFTER = 900;
const GIVE_UP_AFTER = 3;

const overlap = (a: Box, b: Box) => {
  const w = Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x);
  const h = Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y);
  const both = Math.max(0, w) * Math.max(0, h);
  return both / (a.width * a.height + b.width * b.height - both);
};
/** How an object-cover video maps from camera pixels to the screen. */
const cover = (width: number, height: number, w: number, h: number) => {
  const k = Math.max(width / w, height / h);
  return { k, dx: (width - w * k) / 2, dy: (height - h * k) / 2 };
};
const clamp = (v: number, lo: number, hi: number) => Math.max(lo, Math.min(v, Math.max(lo, hi)));
const ease = (from: number, to: number) => from + (to - from) * 0.55;

/** Links printed by FaceCode, and nothing else: other QR codes are ignored. */
function readCode(text: string): { person: string } | { invite: string } | null {
  try {
    const url = new URL(text);
    if (url.host !== location.host) return null;
    const [, kind, value] = /^\/(u|join)\/([\w-]+)\/?$/.exec(url.pathname) ?? [];
    return !value ? null : kind === 'u' ? { person: value } : { invite: value };
  } catch {
    return null;
  }
}

export function Scanner({ me, hasFace, canMatch, circles, companions, startMode, startCircle }: { me: { name: string; color: Color }; hasFace: boolean; canMatch: boolean; circles: CircleChoice[]; companions: Companion[]; startMode: Mode; startCircle: string | null }) {
  const [mode, setMode] = useState<Mode>(startMode);
  const [facing, setFacing] = useState<'user' | 'environment'>(startMode === 'selfie' ? 'user' : 'environment');
  const [shot, setShot] = useState<Shot | null>(null);
  const live = useRef<View>({ tracks: [], width: 1, height: 1 });
  const [engineState, setEngineState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [view, setView] = useState<View>({ tracks: [], width: 1, height: 1 });
  const [found, setFound] = useState<Found[]>([]);
  const [open, setOpen] = useState<Card | null>(null);
  const [trouble, setTrouble] = useState<string | null>(null);
  const { video, ready, problem, retry } = useCamera(!open && !shot, facing);
  const { run, router } = useAction();
  const lastCode = useRef('');

  const show = useCallback((username: string) => run(async () => setOpen(await api<Card>('GET', `/api/u/${username}`))), [run]);

  // Faces. One loop: look, follow each face from frame to frame, ask the server about new ones.
  const faces = hasFace && canMatch;
  useEffect(() => {
    if (!ready || !faces || !video.current) return;
    const element = video.current;
    const canvas = document.createElement('canvas');
    let tracks: Track[] = [];
    let nextId = 1;
    let asking = false;
    let pausedUntil = 0;
    let stop = false;

    async function ask(batch: Track[], body: number[][]) {
      asking = true;
      try {
        const { results } = await api<{ results: Result[] }>('POST', '/api/scan', { faces: body });
        if (stop) return;
        setTrouble(null);
        results.forEach(({ you, people }, i) => {
          const track = batch[i]!;
          const now = performance.now();
          if (people.length || you) {
            track.people = people;
            track.you = you;
            track.numbers = body[i]!;
            track.misses = 0;
            track.askAt = now + 4000; // Look again now and then, in case two people crossed.
          } else {
            track.misses++;
            if (track.misses >= GIVE_UP_AFTER) { track.people = []; track.you = false; }
            track.askAt = now + (track.misses >= GIVE_UP_AFTER ? 2500 : 500);
          }
          const sure = people.length === 1 ? people[0]! : null;
          if (sure) setFound((list) => (list[0]?.id === sure.id ? list : [sure, ...list.filter((p) => p.id !== sure.id)].slice(0, 12)));
        });
      } catch (error) {
        if (stop) return;
        const { status, message } = error instanceof ApiError ? error : { status: 0, message: 'Scanning hit a problem. Still trying.' };
        setTrouble(message);
        pausedUntil = performance.now() + (status === 429 ? 15_000 : 3000);
      } finally {
        asking = false;
      }
    }

    (async () => {
      let engine: Engine;
      try {
        engine = await loadEngine();
      } catch (error) {
        console.error(error);
        if (!stop) setEngineState('failed');
        return;
      }
      if (stop) return;
      setEngineState('ready');
      while (!stop) {
        await new Promise((r) => setTimeout(r, 30));
        if (element.readyState < 2) continue;
        const frame = grab(element, canvas);
        const all = await engine.see(frame).catch(() => []);
        if (stop) return;
        // The picture is cropped to fill the screen. Ignore anyone outside what the user can see.
        const crop = cover(element.clientWidth, element.clientHeight, frame.width, frame.height);
        const seen = all.filter(({ box }) => {
          const x = (box.x + box.width / 2) * crop.k + crop.dx;
          const y = (box.y + box.height / 2) * crop.k + crop.dy;
          return x > 0 && y > 0 && x < element.clientWidth && y < element.clientHeight;
        });
        const now = performance.now();
        const free = new Set(tracks);
        const describe = new Map<Track, () => Promise<number[]>>();
        for (const face of seen) {
          const match = [...free].map((t) => ({ t, o: overlap(t.box, face.box) })).sort((a, b) => b.o - a.o)[0];
          let track: Track;
          if (match && match.o > 0.25) {
            track = match.t;
            free.delete(track);
            track.box = { x: ease(track.box.x, face.box.x), y: ease(track.box.y, face.box.y), width: ease(track.box.width, face.box.width), height: ease(track.box.height, face.box.height) };
          } else {
            track = { id: nextId++, box: face.box, seenAt: now, people: [], you: false, numbers: [], misses: 0, askAt: now + 150 };
            tracks.push(track);
          }
          track.seenAt = now;
          // Tiny or side-on faces give unreliable answers, so wait for a better look.
          if (face.box.width > 44 && Math.abs(face.yaw) < 0.55) describe.set(track, face.describe);
        }
        tracks = tracks.filter((t) => now - t.seenAt < FORGET_AFTER);
        live.current = { tracks: tracks.map((t) => ({ ...t })), width: frame.width, height: frame.height };
        setView(live.current);

        const due = [...describe].filter(([t]) => now >= t.askAt).slice(0, MAX_FACES);
        if (due.length && !asking && now > pausedUntil) {
          // Descriptions are read from this frame, so finish them before the next one replaces it.
          // The question to the server is not awaited: tags keep following faces meanwhile.
          try {
            const body: number[][] = [];
            for (const [, fn] of due) body.push(await fn());
            void ask(due.map(([track]) => track), body);
          } catch {
            // The face slipped out of the frame. The next look will do.
          }
        }
      }
    })();
    return () => {
      stop = true;
      setView((v) => ({ ...v, tracks: [] }));
    };
  }, [ready, faces, video]);

  // QR codes, checked a few times a second alongside faces.
  useEffect(() => {
    if (!ready || !video.current) return;
    const element = video.current;
    const canvas = document.createElement('canvas');
    let stop = false;
    (async () => {
      const { default: jsQR } = await import('jsqr');
      while (!stop) {
        await new Promise((r) => setTimeout(r, 350));
        if (stop || element.readyState < 2) continue;
        const frame = grab(element, canvas, 560);
        const { data } = frame.getContext('2d', { willReadFrequently: true })!.getImageData(0, 0, frame.width, frame.height);
        const text = jsQR(data, frame.width, frame.height, { inversionAttempts: 'dontInvert' })?.data;
        if (!text || text === lastCode.current) continue;
        const code = readCode(text);
        if (!code) continue;
        // Remember it briefly, so closing the card doesn't reopen it at once.
        lastCode.current = text;
        setTimeout(() => (lastCode.current = ''), 5000);
        navigator.vibrate?.(30);
        if ('invite' in code) router.push(`/join/${code.invite}`);
        else await show(code.person);
      }
    })();
    return () => {
      stop = true;
    };
  }, [ready, router, show, video]);

  const snap = async () => {
    if (!video.current) return;
    navigator.vibrate?.(20);
    const photo = grab(video.current, document.createElement('canvas'), 1600);
    const before = live.current;
    setShot({ photo, faces: null });
    let found: ShotFace[] = [];
    try {
      if (faces) {
        const seen = (await (await loadEngine()).see(photo, true)).sort((a, b) => b.box.width - a.box.width).slice(0, MAX_FACES);
        const read: Omit<ShotFace, 'you' | 'people'>[] = [];
        for (const face of seen) read.push({ box: face.box, numbers: await face.describe() });
        const { results } = read.length ? await api<{ results: Result[] }>('POST', '/api/scan', { faces: read.map((f) => f.numbers) }) : { results: [] };
        found = read.map((f, i) => ({ ...f, ...results[i]! }));
        // Someone who blinked or moved for the photo, but was recognised a moment before it.
        const k = photo.width / before.width;
        for (const t of before.tracks) {
          if (!t.you && t.people.length !== 1) continue;
          if (found.some((f) => (t.you ? f.you : f.people.some((p) => p.id === t.people[0]!.id)))) continue;
          const box = { x: t.box.x * k, y: t.box.y * k, width: t.box.width * k, height: t.box.height * k };
          const same = found.find((f) => overlap(f.box, box) > 0.2);
          if (same && (same.you || same.people.length)) continue;
          if (same) Object.assign(same, { numbers: t.numbers, you: t.you, people: t.people });
          else if (found.length < MAX_FACES) found.push({ box, numbers: t.numbers, you: t.you, people: t.people });
        }
      }
    } catch (error) {
      console.error(error); // The picture is still good. People can be added by hand.
    }
    setShot({ photo, faces: found });
  };
  const pick = (next: Mode) => { setMode(next); setFacing(next === 'selfie' ? 'user' : 'environment'); setFound([]); };
  const selfie = mode === 'selfie';
  const named = view.tracks.filter((t) => t.people.length === 1).length;

  const status = selfie
    ? !companions.length ? 'Selfies need a circle' : !hasFace ? 'Get everyone in' : engineState === 'loading' && faces ? 'Getting ready…' : trouble ?? (named ? `${named} ${named === 1 ? 'friend' : 'friends'} in the picture` : 'Get everyone in')
    : !faces
    ? 'Point at a FaceCode QR code'
    : engineState === 'failed'
      ? 'Face scanning couldn’t load. QR codes still work.'
      : engineState === 'loading'
        ? 'Getting ready…'
        : trouble ?? (view.tracks.length ? (view.tracks.some((t) => !t.people.length && t.misses < GIVE_UP_AFTER) ? 'Looking…' : 'Tap a name to see their card') : 'Point at someone from your circles');

  if (shot?.faces) return <Review shot={{ ...shot, faces: shot.faces }} me={me} circles={circles} companions={companions} startCircle={startCircle} onRetake={() => setShot(null)} />;
  return (
    <div className="fixed inset-0 z-30 overflow-hidden bg-coal text-white lg:left-64">
      <video ref={video} playsInline muted className={`absolute inset-0 size-full object-cover ${facing === 'user' ? '-scale-x-100' : ''}`} />
      {ready && <Overlay view={view} mirrored={facing === 'user'} onOpen={(p) => show(p.username)} me={me} quiet={selfie} />}

      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 bg-gradient-to-b from-black/60 to-transparent p-4 pb-10 pt-[calc(env(safe-area-inset-top)+1rem)]">
        <Link href="/circles" aria-label="Close the camera" className="grid size-12 shrink-0 place-items-center rounded-full bg-black/55 backdrop-blur lg:hidden"><X className="size-5" /></Link>
        <p aria-live="polite" className="flex items-center gap-2.5 rounded-full bg-black/55 px-4 py-2.5 font-semibold backdrop-blur">
          {faces && engineState === 'loading' && !problem && <Spinner className="size-4" />}{problem ? 'Camera off' : status}
        </p>
        <button type="button" aria-label="Switch camera" onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))} className="grid size-12 shrink-0 place-items-center rounded-full bg-black/55 backdrop-blur"><SwitchCamera className="size-5" /></button>
      </div>
      <div role="radiogroup" aria-label="Mode" className="absolute left-1/2 top-[calc(env(safe-area-inset-top)+5rem)] z-10 flex -translate-x-1/2 gap-1 rounded-full bg-black/55 p-1 backdrop-blur">
        {([['selfie', 'Selfie'], ['names', 'Who’s that?']] as const).map(([id, label]) => <button key={id} type="button" role="radio" aria-checked={mode === id} onClick={() => pick(id)} className="h-10 whitespace-nowrap rounded-full px-5 font-display font-bold aria-checked:bg-white aria-checked:text-coal">{label}</button>)}
      </div>
      {shot && <div role="status" className="absolute inset-0 z-50 grid animate-fade place-content-center justify-items-center gap-4 bg-sun font-display text-3xl font-extrabold text-coal"><Spinner className="size-10" />Seeing who’s here…</div>}

      {problem && (
        <div role="alert" className="absolute inset-0 -z-0 grid place-content-center justify-items-center gap-2 p-8 text-center">
          <h1 className="text-2xl font-extrabold">{CAMERA_HELP[problem].title}</h1>
          <p className="max-w-sm text-white/75">{CAMERA_HELP[problem].text}</p>
          <button type="button" onClick={retry} className={buttonClass({}, 'mt-3 !bg-sun !text-coal')}>Try again</button>
        </div>
      )}

      <div className="absolute inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1.5rem)] grid gap-3 px-4">
        {selfie && !problem && companions.length === 0 && (
          <div className="tone-sun toned mx-auto w-full max-w-md rounded-3xl p-5">
            <h2 className="text-xl font-extrabold">{circles.length ? 'Nobody else here yet' : 'First, get your people together'}</h2>
            <p className="mt-1 text-pretty">{circles.length ? 'Once someone joins your circle, a selfie with them counts.' : 'Start a circle and invite your friends. Then every selfie together counts.'}</p>
            <Link href={circles.length ? `/circles/${circles[0]!.id}?invite=1` : '/circles/new'} className={buttonClass({}, 'mt-4 !bg-coal !text-white')}>{circles.length ? 'Invite people' : 'Start a circle'}</Link>
          </div>
        )}
        {selfie && !problem && companions.length > 0 && (
          <div className="grid justify-items-center gap-3">
            {!hasFace && <Link href="/me/face?next=/scan" className="rounded-full bg-black/55 px-4 py-2 text-sm font-semibold underline underline-offset-4 backdrop-blur">Add your face to tag friends automatically</Link>}
            <button type="button" disabled={!ready || !!shot} onClick={snap} aria-label="Take the selfie" className="group grid size-22 place-items-center rounded-full border-[5px] border-white bg-white/20 transition active:scale-95 disabled:opacity-50"><span className="block size-16 rounded-full bg-sun transition group-active:scale-90" /></button>
          </div>
        )}
        {!selfie && !faces && !problem && (
          <div className="tone-sun toned mx-auto w-full max-w-md rounded-3xl p-5">
            <h2 className="text-xl font-extrabold">{hasFace ? 'Nobody to recognise yet' : 'Add your face to recognise others'}</h2>
            <p className="mt-1 text-pretty">{hasFace ? 'Join or start a circle with recognition on. Until then, you can scan QR codes.' : 'It works both ways: you can recognise people who can recognise you. QR codes work without it.'}</p>
            <Link href={hasFace ? '/circles' : '/me/face?next=/scan'} className={buttonClass({}, 'mt-4 !bg-coal !text-white')}>{hasFace ? 'Go to circles' : 'Add my face'}</Link>
          </div>
        )}
        {!selfie && found.length > 0 && (
          <ul aria-label="Recognised just now" className="mx-auto flex max-w-full gap-2 overflow-x-auto rounded-full bg-black/55 p-1.5 backdrop-blur [scrollbar-width:none]">
            {found.map((p) => (
              <li key={p.id} className="animate-slap">
                <button type="button" onClick={() => show(p.username)} className="flex items-center gap-2 rounded-full bg-white/15 py-1 pl-1 pr-4 font-semibold"><Avatar person={p} className="size-10 text-sm" /> {p.name.split(' ')[0]}</button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open ? `It’s ${open.name.split(' ')[0]}` : ''}>
        {open && <PersonCard key={open.id} card={open} signedIn onGone={() => { setFound((l) => l.filter((p) => p.id !== open.id)); setOpen(null); }} />}
      </Sheet>
    </div>
  );
}

/** Brackets and name tags that stay stuck to faces. Maps camera pixels to an object-cover video. */
function Overlay({ view, mirrored, onOpen, me, quiet }: { view: View; mirrored: boolean; onOpen: (p: Found) => void; me: { name: string; color: Color }; /** For selfies: no “No match” under the faces of people who aren't in a circle. */ quiet: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry!.contentRect.width, height: entry!.contentRect.height }));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  const { k, dx, dy } = cover(size.width, size.height, view.width, view.height);
  return (
    <div ref={ref} className="absolute inset-0">
      {size.width > 0 && view.tracks.map((t) => {
        const pad = t.box.width * 0.12;
        const w = (t.box.width + pad * 2) * k;
        const h = (t.box.height + pad * 2) * k;
        const x = (t.box.x - pad) * k + dx;
        const left = mirrored ? size.width - x - w : x;
        const top = (t.box.y - pad) * k + dy;
        const known = t.people.length > 0 || t.you;
        const gaveUp = !known && t.misses >= GIVE_UP_AFTER;
        // Tags stay reachable: clear of the edges, the top bar and the tab bar.
        const tagX = clamp(left + w / 2, 84, size.width - 84);
        const tagY = clamp(top + h + 8, 140, size.height - (quiet ? 240 : 170) - (t.people.length > 1 ? (t.people.length - 1) * 76 : 0));
        return (
          <div key={t.id}>
            <svg aria-hidden="true" style={{ width: w, height: h, transform: `translate(${left}px, ${top}px)` }} className={`absolute left-0 top-0 transition-transform duration-75 ease-linear overflow-visible ${known ? 'text-sun' : gaveUp ? 'text-white/40' : 'animate-pulse text-white'}`} viewBox="0 0 100 100" preserveAspectRatio="none">
              <path vectorEffect="non-scaling-stroke" d="M0 26V14A14 14 0 0 1 14 0H26M74 0H86A14 14 0 0 1 100 14V26M100 74V86A14 14 0 0 1 86 100H74M26 100H14A14 14 0 0 1 0 86V74" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
            </svg>
            <div style={{ transform: `translate(${tagX}px, ${tagY}px) translateX(-50%)` }} className="absolute left-0 top-0 flex flex-col items-center gap-1.5 transition-transform duration-75 ease-linear">
              {t.you && (
                <p className={`tone-${me.color} toned animate-slap whitespace-nowrap rounded-2xl p-1 text-center shadow-xl`}>
                  <span className="block px-3 pb-0.5 text-xs font-bold">Hello, I’m</span>
                  <span className="block rounded-xl bg-white px-4 py-1.5 font-display text-2xl font-extrabold leading-tight text-coal">{me.name.split(' ')[0]}</span>
                </p>
              )}
              {t.people.map((p, i) => (
                <button key={p.id} type="button" onClick={() => onOpen(p)} className={`tone-${p.color} toned animate-slap whitespace-nowrap rounded-2xl p-1 text-center shadow-xl`}>
                  <span className="block px-3 pb-0.5 text-xs font-bold">{t.people.length > 1 ? (i ? 'or maybe' : 'Could be') : 'Hello, I’m'}</span>
                  <span className="block rounded-xl bg-white px-4 py-1.5 font-display text-2xl font-extrabold leading-tight text-coal">{p.name.split(' ')[0]}</span>
                </button>
              ))}
              {gaveUp && !quiet && <p className="whitespace-nowrap rounded-full bg-black/60 px-3 py-1.5 text-sm font-semibold">No match</p>}
            </div>
          </div>
        );
      })}
    </div>
  );
}


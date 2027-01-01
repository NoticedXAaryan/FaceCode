'use client';

import { SwitchCamera, X } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { MAX_FACES, type Color } from '@/lib/constants';
import type { Companion } from '@/lib/moments';
import type { Card, CircleRef, Person } from '@/lib/people';
import { api, useAction } from '../client';
import { Review, type CircleChoice, type Shot, type ShotFace } from '../moments/review';
import { PersonCard } from '../person-card';
import { Sheet } from '../sheet';
import { buttonClass, Spinner } from '../ui';
import { grab, loadEngine, type Box, type Engine } from './engine';
import { CAMERA_HELP, useCamera } from './use-camera';

type Result = { you: boolean; people: (Person & { circles: CircleRef[] })[] };
/** A face being followed from frame to frame. Nobody is named until there's a picture. */
type Track = { id: number; box: Box; seenAt: number; /** The latest good look at it. Stays on this phone unless a selfie is taken. */ numbers: number[] | null; lookAt: number };
type View = { tracks: Track[]; width: number; height: number };

const FORGET_AFTER = 900;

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

/** The camera for selfies. It names people in a picture they're posing for, never in a live view. */
export function Scanner({ me, hasFace, canMatch, circles, companions, startCircle }: { me: { name: string; color: Color }; hasFace: boolean; canMatch: boolean; circles: CircleChoice[]; companions: Companion[]; startCircle: string | null }) {
  const [facing, setFacing] = useState<'user' | 'environment'>('user');
  const [shot, setShot] = useState<Shot | null>(null);
  const live = useRef<View>({ tracks: [], width: 1, height: 1 });
  const [engineState, setEngineState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [view, setView] = useState<View>({ tracks: [], width: 1, height: 1 });
  const [open, setOpen] = useState<Card | null>(null);
  const { video, ready, problem, retry } = useCamera(!open && !shot, facing);
  const { run, router } = useAction();
  const lastCode = useRef('');

  const show = useCallback((username: string) => run(async () => setOpen(await api<Card>('GET', `/api/u/${username}`))), [run]);

  // Finds faces and keeps a good look at each, in case someone blinks for the picture. All of it stays here.
  const faces = hasFace && canMatch;
  useEffect(() => {
    if (!ready || !faces || !video.current) return;
    const element = video.current;
    const canvas = document.createElement('canvas');
    let tracks: Track[] = [];
    let nextId = 1;
    let stop = false;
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
        for (const face of seen) {
          const match = [...free].map((t) => ({ t, o: overlap(t.box, face.box) })).sort((a, b) => b.o - a.o)[0];
          let track: Track;
          if (match && match.o > 0.25) {
            track = match.t;
            free.delete(track);
            track.box = { x: ease(track.box.x, face.box.x), y: ease(track.box.y, face.box.y), width: ease(track.box.width, face.box.width), height: ease(track.box.height, face.box.height) };
          } else {
            track = { id: nextId++, box: face.box, seenAt: now, numbers: null, lookAt: now + 150 };
            tracks.push(track);
          }
          track.seenAt = now;
          // Tiny or side-on faces give unreliable answers, so wait for a better look.
          if (now >= track.lookAt && face.box.width > 44 && Math.abs(face.yaw) < 0.55) {
            track.numbers = await face.describe().catch(() => track.numbers);
            track.lookAt = now + 1500;
          }
        }
        if (stop) return;
        tracks = tracks.filter((t) => now - t.seenAt < FORGET_AFTER);
        live.current = { tracks: tracks.map((t) => ({ ...t })), width: frame.width, height: frame.height };
        setView(live.current);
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
        const looks: { box: Box; numbers: number[] }[] = [];
        for (const face of seen) looks.push({ box: face.box, numbers: await face.describe() });
        // Someone who blinked or moved for the photo, but was looking a moment before it.
        const k = photo.width / before.width;
        for (const t of before.tracks) if (t.numbers) looks.push({ box: { x: t.box.x * k, y: t.box.y * k, width: t.box.width * k, height: t.box.height * k }, numbers: t.numbers });
        const sent = looks.slice(0, MAX_FACES);
        const { results } = sent.length ? await api<{ results: Result[] }>('POST', '/api/scan', { faces: sent.map((l) => l.numbers) }) : { results: [] };
        const named = (f: Pick<ShotFace, 'you' | 'people'>) => f.you || f.people.length > 0;
        sent.forEach((look, i) => {
          const face = { ...look, ...results[i]! };
          const same = found.find((f) => overlap(f.box, face.box) > 0.2);
          if (same) {
            if (!named(same) && named(face)) Object.assign(same, { numbers: face.numbers, you: face.you, people: face.people });
            return;
          }
          const there = named(face) && found.some((f) => (face.you ? f.you : f.people.some((p) => p.id === face.people[0]!.id)));
          if (!there && (named(face) || i < seen.length)) found.push(face);
        });
      }
    } catch (error) {
      console.error(error); // The picture is still good. People can be added by hand.
      found = [];
    }
    setShot({ photo, faces: found });
  };
  const status = !companions.length ? 'Selfies need a circle' : faces && engineState === 'loading' ? 'Getting ready…' : view.tracks.length > 1 ? `${view.tracks.length} people in the picture` : 'Get everyone in';

  if (shot?.faces) return <Review shot={{ ...shot, faces: shot.faces }} me={me} circles={circles} companions={companions} startCircle={startCircle} onRetake={() => setShot(null)} />;
  return (
    <div className="fixed inset-0 z-30 overflow-hidden bg-coal text-white lg:left-64">
      <video ref={video} playsInline muted className={`absolute inset-0 size-full object-cover ${facing === 'user' ? '-scale-x-100' : ''}`} />
      {ready && <Overlay view={view} mirrored={facing === 'user'} />}

      <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between gap-3 bg-gradient-to-b from-black/60 to-transparent p-4 pb-10 pt-[calc(env(safe-area-inset-top)+1rem)]">
        <Link href="/circles" aria-label="Close the camera" className="grid size-12 shrink-0 place-items-center rounded-full bg-black/55 backdrop-blur lg:hidden"><X className="size-5" /></Link>
        <p aria-live="polite" className="flex items-center gap-2.5 rounded-full bg-black/55 px-4 py-2.5 font-semibold backdrop-blur">
          {faces && engineState === 'loading' && !problem && <Spinner className="size-4" />}{problem ? 'Camera off' : status}
        </p>
        <button type="button" aria-label="Switch camera" onClick={() => setFacing((f) => (f === 'user' ? 'environment' : 'user'))} className="grid size-12 shrink-0 place-items-center rounded-full bg-black/55 backdrop-blur"><SwitchCamera className="size-5" /></button>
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
        {!problem && companions.length === 0 && (
          <div className="tone-sun toned mx-auto w-full max-w-md rounded-3xl p-5">
            <h2 className="text-xl font-extrabold">{circles.length ? 'Nobody else here yet' : 'First, get your people together'}</h2>
            <p className="mt-1 text-pretty">{circles.length ? 'Once someone joins your circle, a selfie with them counts.' : 'Start a circle and invite your friends. Then every selfie together counts.'}</p>
            <Link href={circles.length ? `/circles/${circles[0]!.id}?invite=1` : '/circles/new'} className={buttonClass({}, 'mt-4 !bg-coal !text-white')}>{circles.length ? 'Invite people' : 'Start a circle'}</Link>
          </div>
        )}
        {!problem && companions.length > 0 && (
          <div className="grid justify-items-center gap-3">
            {!hasFace && <Link href="/me/face?next=/scan" className="rounded-full bg-black/55 px-4 py-2 text-sm font-semibold underline underline-offset-4 backdrop-blur">Add your face to tag friends automatically</Link>}
            <button type="button" disabled={!ready || !!shot} onClick={snap} aria-label="Take the selfie" className="group grid size-22 place-items-center rounded-full border-[5px] border-white bg-white/20 transition active:scale-95 disabled:opacity-50"><span className="block size-16 rounded-full bg-sun transition group-active:scale-90" /></button>
          </div>
        )}
      </div>

      <Sheet open={!!open} onClose={() => setOpen(null)} title={open ? `It’s ${open.name.split(' ')[0]}` : ''}>
        {open && <PersonCard key={open.id} card={open} signedIn onGone={() => setOpen(null)} />}
      </Sheet>
    </div>
  );
}

/** Brackets around the faces it can see. Maps camera pixels to an object-cover video. */
function Overlay({ view, mirrored }: { view: View; mirrored: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setSize({ width: entry!.contentRect.width, height: entry!.contentRect.height }));
    observer.observe(ref.current!);
    return () => observer.disconnect();
  }, []);
  const { k, dx, dy } = cover(size.width, size.height, view.width, view.height);
  return (
    <div ref={ref} aria-hidden="true" className="absolute inset-0">
      {size.width > 0 && view.tracks.map((t) => {
        const pad = t.box.width * 0.12;
        const w = (t.box.width + pad * 2) * k;
        const h = (t.box.height + pad * 2) * k;
        const x = (t.box.x - pad) * k + dx;
        const left = mirrored ? size.width - x - w : x;
        return (
          <svg key={t.id} style={{ width: w, height: h, transform: `translate(${left}px, ${(t.box.y - pad) * k + dy}px)` }} className="absolute left-0 top-0 overflow-visible text-sun transition-transform duration-75 ease-linear" viewBox="0 0 100 100" preserveAspectRatio="none">
            <path vectorEffect="non-scaling-stroke" d="M0 26V14A14 14 0 0 1 14 0H26M74 0H86A14 14 0 0 1 100 14V26M100 74V86A14 14 0 0 1 86 100H74M26 100H14A14 14 0 0 1 0 86V74" fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" />
          </svg>
        );
      })}
    </div>
  );
}

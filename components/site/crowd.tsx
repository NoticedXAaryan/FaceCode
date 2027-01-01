'use client';

import { useEffect, useRef, useState } from 'react';
import type { Color } from '@/lib/constants';
import { Buddy, type BuddyName } from '../buddy';

type Guest = { who: BuddyName; name: string | null; color: Color; /** Percent from the left, and height as a share of the scene. */ x: number; size: number; back?: boolean };

/** Freya is a stranger: she isn't in your circle, so she stays one. */
const GUESTS: Guest[] = [
  { who: 'otis', name: 'Otis', color: 'tomato', x: 13, size: 0.74, back: true },
  { who: 'freya', name: null, color: 'sun', x: 39, size: 0.7, back: true },
  { who: 'ines', name: 'Inés', color: 'cobalt', x: 63, size: 0.74, back: true },
  { who: 'sam', name: 'Sam', color: 'violet', x: 88, size: 0.72, back: true },
  { who: 'maya', name: 'Maya', color: 'leaf', x: 26, size: 0.86 },
  { who: 'ben', name: 'Ben', color: 'cobalt', x: 51, size: 0.9 },
  { who: 'yuki', name: 'Yuki', color: 'teal', x: 76, size: 0.84 },
];
const TOUR = [5, 4, 1, 6, 2, 0, 3];

/** Move over the crowd and a viewfinder names each person, as the app does. Left alone, it wanders. */
export function Crowd() {
  const scene = useRef<HTMLDivElement>(null);
  const [target, setTarget] = useState(5);
  const [size, setSize] = useState({ w: 0, h: 0 });
  /** Turns to sit out after someone points at the crowd themselves. */
  const pause = useRef(0);

  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setSize({ w: e!.contentRect.width, h: e!.contentRect.height }));
    observer.observe(scene.current!);
    let step = 0;
    const timer = setInterval(() => {
      if (pause.current > 0) return void pause.current--;
      if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
      step = (step + 1) % TOUR.length;
      setTarget(TOUR[step]!);
    }, 2300);
    return () => {
      observer.disconnect();
      clearInterval(timer);
    };
  }, []);

  // On narrow screens the crowd is wider than the view, so people overlap like a real one.
  const unit = Math.min(size.h * 1.1, size.w * (size.w < 640 ? 0.74 : 0.86), 560);
  const place = (g: Guest) => {
    const height = unit * g.size;
    const width = height * (200 / 240);
    return { width, height, left: (g.x / 100) * size.w - width / 2 };
  };
  const guest = GUESTS[target]!;
  const spot = place(guest);
  const face = { side: spot.width * 0.66, x: spot.left + spot.width / 2, y: size.h - spot.height + spot.height * 0.42 };
  const pick = (i: number) => {
    pause.current = 2;
    setTarget(i);
  };

  return (
    <div
      ref={scene}
      onPointerMove={(e) => {
        if (e.pointerType !== 'mouse') return;
        const box = e.currentTarget.getBoundingClientRect();
        const x = ((e.clientX - box.left) / box.width) * 100;
        const y = (e.clientY - box.top) / box.height;
        const nearest = GUESTS.map((g, i) => ({ i, d: Math.abs(g.x - x) + (g.back && y > 0.62 ? 14 : 0) })).sort((a, b) => a.d - b.d)[0]!;
        pick(nearest.i);
      }}
      className="relative size-full select-none"
    >
      {size.w > 0 && (
        <>
          {GUESTS.map((g, i) => {
            const { width, height, left } = place(g);
            return (
              <button
                key={g.who} type="button" onClick={() => pick(i)} onFocus={() => pick(i)}
                aria-label={g.name ? `Point the camera at ${g.name}` : 'Point the camera at someone you don’t share a circle with'}
                className="absolute bottom-0 origin-bottom outline-none transition-transform duration-300 ease-out"
                style={{ width, height, left, zIndex: target === i ? 2 : undefined, transform: target === i ? 'scale(1.04)' : 'none', animation: `rise 0.7s ${0.12 * (i % 4) + (g.back ? 0 : 0.25)}s cubic-bezier(.2,.9,.3,1.2) both` }}
              >
                <Buddy look={g.who} className="size-full" />
              </button>
            );
          })}
          <div aria-hidden="true" className="pointer-events-none absolute left-0 top-0 z-3 transition-transform duration-500 ease-[cubic-bezier(.3,1.3,.5,1)]" style={{ transform: `translate(${face.x}px, ${face.y}px)` }}>
            <svg viewBox="0 0 100 100" className="absolute -translate-x-1/2 -translate-y-1/2 overflow-visible transition-[width,height] duration-300" style={{ width: face.side, height: face.side }}>
              <path d="M0 26V16A16 16 0 0 1 16 0H26M74 0H84A16 16 0 0 1 100 16V26M100 74V84A16 16 0 0 1 84 100H74M26 100H16A16 16 0 0 1 0 84V74" fill="none" stroke={guest.name ? '#fff' : '#15171c'} strokeWidth="5" strokeLinecap="round" strokeOpacity={guest.name ? 1 : 0.45} />
            </svg>
            <div key={target} className="absolute -translate-x-1/2" style={{ top: Math.min(face.side * 0.5 + 6, size.h - face.y - (size.w < 640 ? 84 : 116)) }}>
              {guest.name ? (
                <div className={`tone-${guest.color} toned animate-slap whitespace-nowrap rounded-[1.1rem] p-1.5 text-center shadow-[0_10px_30px_rgb(0_0_0/.25)] ${guest.color === 'sun' ? 'outline-2 outline-coal' : ''}`} style={{ animationDelay: '0.3s' }}>
                  <p className="px-3 pb-1 text-xs font-bold sm:text-sm">Hello, I’m</p>
                  <p className="rounded-xl bg-white px-5 py-1 font-display text-2xl font-extrabold text-coal sm:px-7 sm:py-2 sm:text-4xl">{guest.name}</p>
                </div>
              ) : (
                <p className="animate-slap whitespace-nowrap rounded-full bg-coal px-4 py-2 text-sm font-bold text-white sm:text-base" style={{ animationDelay: '0.3s' }}>No match. Not in your circles.</p>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

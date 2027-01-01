'use client';

import { Camera } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { Color } from '@/lib/constants';
import { Buddy, type BuddyName } from '../buddy';

type Guest = { who: BuddyName; name: string | null; color: Color; /** Percent from the left, and height as a share of the scene. */ x: number; size: number; back?: boolean };

/** Freya isn't in the circle, so the photo doesn't find her. */
const GUESTS: Guest[] = [
  { who: 'otis', name: 'Otis', color: 'tomato', x: 13, size: 0.74, back: true },
  { who: 'freya', name: null, color: 'sun', x: 39, size: 0.7, back: true },
  { who: 'ines', name: 'Inés', color: 'cobalt', x: 63, size: 0.74, back: true },
  { who: 'sam', name: 'Sam', color: 'violet', x: 88, size: 0.72, back: true },
  { who: 'maya', name: 'Maya', color: 'leaf', x: 26, size: 0.86 },
  { who: 'ben', name: 'Ben', color: 'cobalt', x: 51, size: 0.9 },
  { who: 'yuki', name: 'Yuki', color: 'teal', x: 76, size: 0.84 },
];
/** The whole product in one tap: flash, and everybody's name tag lands. */
export function Crowd() {
  const scene = useRef<HTMLButtonElement>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  /** How many photos so far. */
  const [shots, setShots] = useState(0);

  useEffect(() => {
    const observer = new ResizeObserver(([e]) => setSize({ w: e!.contentRect.width, h: e!.contentRect.height }));
    observer.observe(scene.current!);
    const first = setTimeout(() => setShots((n) => n || 1), 1500);
    return () => {
      observer.disconnect();
      clearTimeout(first);
    };
  }, []);

  // On narrow screens the crowd is wider than the view, so people overlap like a real one.
  const small = size.w < 640;
  const tallest = Math.max(...GUESTS.map((g) => g.size));
  const unit = Math.min((size.h - 60) / tallest, size.w * (small ? 0.74 : 0.86), 560);
  return (
    <button
      ref={scene} type="button" onClick={() => setShots((n) => n + 1)} aria-label="Take a photo"
      className="group relative block size-full select-none outline-none"
    >
      {size.w > 0 && GUESTS.map((g, i) => {
        const height = unit * g.size;
        const width = height * (200 / 240);
        return (
          <span key={g.who} className="absolute bottom-0 block origin-bottom" style={{ width, height, left: (g.x / 100) * size.w - width / 2, animation: `rise 0.7s ${0.12 * (i % 4) + (g.back ? 0 : 0.25)}s cubic-bezier(.2,.9,.3,1.2) both` }}>
            <span key={shots} className="block size-full origin-bottom" style={shots ? { animation: `cheese 0.5s ${i * 0.04}s ease-out` } : undefined}><Buddy look={g.who} className="size-full" /></span>
          </span>
        );
      })}
      {/* In front of everyone, so no shoulder covers a name. */}
      {size.w > 0 && shots > 0 && GUESTS.map((g, i) => {
        const height = unit * g.size;
        const tag = Math.max(unit * (g.back ? 0.05 : 0.064), small ? 13 : 0);
        return g.name && (
              <span key={`${g.who}-${shots}`} className="absolute z-3 flex w-0 justify-center" style={{ left: `${g.x}%`, top: size.h - height * 0.34 }}>
                <span className={`tone-${g.color} toned animate-slap whitespace-nowrap text-center font-display shadow-[0_10px_30px_rgb(0_0_0/.25)]`} style={{ fontSize: tag, borderRadius: '0.6em', padding: '0.18em', animationDelay: `${0.25 + i * 0.09}s`, rotate: `${[-3, 2, -2, 3, 2, -2, 1][i]}deg` }}>
                  <span className="block font-bold leading-tight" style={{ fontSize: '0.45em', padding: '0.15em 0.6em 0.25em' }}>Hello, I’m</span>
                  <span className="block bg-white font-extrabold leading-none text-coal" style={{ borderRadius: '0.42em', padding: '0.22em 0.7em 0.3em' }}>{g.name}</span>
                </span>
              </span>
        );
      })}
      {shots > 0 && <span key={`flash-${shots}`} aria-hidden="true" className="pointer-events-none fixed inset-0 z-10 bg-white [animation:flash_0.5s_ease-out_both]" />}
      <span style={{ bottom: unit * tallest + 12 }} className="absolute left-1/2 z-4 flex -translate-x-1/2 items-center gap-2 whitespace-nowrap rounded-full bg-coal px-4 py-2 text-sm font-bold text-white transition-transform group-hover:scale-105 group-focus-visible:outline-3 group-focus-visible:outline-offset-3 group-focus-visible:outline-cobalt sm:text-base">
        <Camera className="size-4 sm:size-5" aria-hidden="true" /><span aria-live="polite">{shots > 1 ? `That’s ${shots} photos they all have` : shots ? 'They’ve all got it. Take another?' : 'Say cheese'}</span>
      </span>
    </button>
  );
}

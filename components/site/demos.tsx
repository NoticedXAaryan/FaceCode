'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { Color } from '@/lib/constants';
import { Buddy, type BuddyName } from '../buddy';
import { buttonClass, Switch } from '../ui';

const RULES = [
  { id: 'circle', label: 'You’ve both joined the same circle' },
  { id: 'face', label: 'Noor has added a face scan' },
  { id: 'on', label: 'Noor left photo finding switched on there' },
  { id: 'you', label: 'You’ve done both of those too' },
] as const;

/** Every rule has to be true. Flip any one and the photo stays with whoever took it. */
export function RulesDemo() {
  const [rules, setRules] = useState<Record<string, boolean>>({ circle: true, face: true, on: true, you: true });
  const known = RULES.every((r) => rules[r.id]);
  return (
    <div className="grid items-center gap-8 rounded-[2.5rem] bg-white/7 p-5 sm:p-8 md:grid-cols-[1fr_1.15fr]">
      <div className="relative mx-auto w-full max-w-80 overflow-hidden rounded-[2rem] bg-[#262a33] pt-8" aria-live="polite">
        <Buddy look="noor" className={`mx-auto w-4/5 transition duration-500 ${known ? '' : 'opacity-60 saturate-[.35]'}`} />
        <svg viewBox="0 0 100 100" aria-hidden="true" className={`absolute left-1/2 top-[27%] w-[50%] -translate-x-1/2 overflow-visible transition-colors ${known ? 'text-sun' : 'text-white/35'}`}>
          <path d="M0 26V16A16 16 0 0 1 16 0H26M74 0H84A16 16 0 0 1 100 16V26M100 74V84A16 16 0 0 1 84 100H74M26 100H16A16 16 0 0 1 0 84V74" fill="none" stroke="currentColor" strokeWidth="4.500" strokeLinecap="round" />
        </svg>
        <div key={String(known)} className="absolute inset-x-0 bottom-5 flex justify-center">
          {known ? (
            <div className="tone-sun toned animate-slap rounded-[1.2rem] p-1.5 text-center shadow-xl"><p className="px-3 pb-1 text-sm font-bold">Sent to</p><p className="rounded-xl bg-white px-7 py-1.5 font-display text-3xl font-extrabold text-coal">Noor</p></div>
          ) : <p className="animate-slap rounded-full bg-coal px-5 py-2.5 font-bold text-white">Someone we don’t know</p>}
        </div>
      </div>
      <fieldset className="grid gap-1">
        <legend className="mb-3 font-display text-2xl font-bold">Your photo only finds Noor if all four are true. Try switching one off.</legend>
        {RULES.map((r) => (
          <div key={r.id} className="border-b border-white/12 py-3.5 last:border-0 [--color-line:rgb(255_255_255/.22)] [--line:rgb(255_255_255/.22)]">
            <Switch label={r.label} checked={rules[r.id]!} onChange={(v) => setRules((now) => ({ ...now, [r.id]: v }))} />
          </div>
        ))}
      </fieldset>
    </div>
  );
}

const DECK: { who: BuddyName; name: string; clue: string; choices: string[] }[] = [
  { who: 'ines', name: 'Inés', clue: 'Plays bass. Will tell you about it.', choices: ['Maya', 'Inés', 'Freya'] },
  { who: 'otis', name: 'Otis', clue: 'Brings the good biscuits.', choices: ['Otis', 'Leo', 'Ben'] },
  { who: 'yuki', name: 'Yuki', clue: 'Undefeated at table tennis.', choices: ['Noor', 'Sam', 'Yuki'] },
];

export function QuizDemo() {
  const [at, setAt] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const card = DECK[at % DECK.length]!;
  const right = picked === card.name;
  return (
    <div className="mx-auto w-full max-w-sm rotate-2 rounded-[2.5rem] bg-card p-5 text-ink shadow-[0_24px_60px_rgb(0_0_0/.18)]">
      <div key={at} className="tone-leaf toned animate-rise overflow-hidden rounded-[1.75rem] pt-6"><Buddy look={card.who} className="mx-auto w-3/5" /></div>
      <div className="mt-4 grid gap-2">
        {card.choices.map((name) => (
          <button key={name} type="button" disabled={!!picked} onClick={() => setPicked(name)} className={`h-12 rounded-2xl font-display text-lg font-bold transition-colors ${!picked ? 'bg-sunk hover:bg-line' : name === card.name ? 'tone-leaf toned' : name === picked ? 'tone-tomato toned' : 'bg-sunk opacity-45'}`}>{name}</button>
        ))}
      </div>
      <div aria-live="polite" className="mt-3 flex min-h-12 items-center justify-between gap-3">
        <p className="text-muted">{!picked ? 'Who’s this?' : <><b className="text-ink">{right ? 'Yes!' : `This is ${card.name}.`}</b> {card.clue}</>}</p>
        {picked && <button type="button" onClick={() => { setAt((n) => n + 1); setPicked(null); }} className={buttonClass({ size: 'sm' })}>Next</button>}
      </div>
    </div>
  );
}

/** Your name on a tag is the pitch. The sign-up form starts filled in. */
export function TagMaker() {
  const [name, setName] = useState('');
  const router = useRouter();
  const length = name.length;
  const size = length > 16 ? 'clamp(1.75rem,6vw,3.5rem)' : length > 9 ? 'clamp(2.25rem,8.500vw,5rem)' : 'clamp(3.25rem,13vw,7.500rem)';
  return (
    <form className="mx-auto w-full max-w-3xl" onSubmit={(e) => { e.preventDefault(); router.push(name.trim() ? `/signup?name=${encodeURIComponent(name.trim())}` : '/signup'); }}>
      <div className="-rotate-2 rounded-[2.5rem] bg-coal p-3 text-white shadow-[0_30px_80px_rgb(0_0_0/.25)] transition-transform duration-300 focus-within:rotate-0 sm:rounded-[3.5rem] sm:p-5">
        <label htmlFor="tag-name" className="block pb-4 pt-3 text-center font-display text-2xl font-bold sm:text-4xl">Hello, I’m</label>
        <input
          id="tag-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={26} autoComplete="given-name" placeholder="your name"
          style={{ fontSize: size }}
          className="h-[clamp(8rem,24vw,14rem)] w-full rounded-[1.9rem] bg-white px-4 text-center font-display font-extrabold tracking-tight text-coal caret-tomato outline-none transition-[font-size] placeholder:text-coal/20 focus-visible:outline-none sm:rounded-[2.5rem]"
        />
      </div>
      <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
        <button type="submit" className={buttonClass({}, 'h-14 !bg-coal px-8 text-lg !text-white')}>Make it mine</button>
        <Link href="/login" className={buttonClass({ variant: 'ghost' }, '!text-coal hover:!bg-black/10')}>I already have one</Link>
      </div>
    </form>
  );
}

const WEEKS = 20;
type Pal = { who: BuddyName; name: string; color: Color; line: string; on: (week: number, day: number) => boolean };
const PALS: Pal[] = [
  { who: 'ben', name: 'Ben', color: 'teal', line: 'Nearly every Sunday. Somebody should tell him he’s your best friend.', on: (w, d) => (d === 6 && w % 7 !== 3) || (d === 2 && w % 5 === 1) },
  { who: 'maya', name: 'Maya', color: 'sun', line: 'You live together. It shows.', on: (w, d) => (w * 7 + d * 5) % 3 !== 0 && w > 1 },
  { who: 'otis', name: 'Otis', color: 'tomato', line: 'First Friday of the month, without fail.', on: (w, d) => d === 4 && w % 4 === 2 },
  { who: 'ines', name: 'Inés', color: 'rose', line: 'Inseparable until October. It’s been nine weeks. Maybe wave?', on: (w, d) => w < 11 && (w * 3 + d * 2) % 5 === 0 },
];

/** Pick a friend, see your days with them. */
export function DaysDemo() {
  const [at, setAt] = useState(0);
  const pal = PALS[at]!;
  const cells = Array.from({ length: WEEKS * 7 }, (_, i) => pal.on(Math.floor(i / 7), i % 7));
  return (
    <div className="rounded-[2.5rem] bg-card p-5 text-ink shadow-[0_24px_60px_rgb(0_0_0/.18)] sm:p-7">
      <div role="radiogroup" aria-label="Friend" className="flex gap-2 sm:gap-3">
        {PALS.map((p, i) => (
          <button key={p.who} type="button" role="radio" aria-checked={i === at} aria-label={p.name} onClick={() => setAt(i)} className={`tone-${p.color} toned aspect-square w-16 overflow-hidden rounded-full opacity-45 transition-all duration-300 hover:opacity-80 aria-checked:scale-110 aria-checked:opacity-100 aria-checked:outline-3 aria-checked:outline-offset-2 aria-checked:outline-ink sm:w-20`}><Buddy look={p.who} className="mt-[8%] w-full" /></button>
        ))}
      </div>
      <p className="mt-6 font-display text-4xl font-extrabold tracking-tight">{cells.filter(Boolean).length} days with {pal.name}</p>
      <p aria-live="polite" className="mt-1 min-h-14 text-pretty text-lg text-muted">{pal.line}</p>
      <div aria-hidden="true" className={`tone-${pal.color} mt-3 grid grid-flow-col grid-rows-7 gap-[3px] sm:gap-1`}>
        {cells.map((on, i) => <span key={i} className={`aspect-square rounded-[28%] transition-[background-color,scale] duration-300 ${on ? 'scale-100 bg-[var(--tone)]' : 'scale-[.82] bg-sunk'}`} style={{ transitionDelay: `${Math.floor(i / 7) * 14}ms` }} />)}
      </div>
      <p className="mt-2 flex justify-between text-sm text-muted"><span>August</span><span>Now</span></p>
    </div>
  );
}

'use client';

import { Camera, Hand } from 'lucide-react';
import { useState } from 'react';
import type { Friend } from '@/lib/moments';
import { daysBetween, toDay, weekOf, weeksInARow } from '@/lib/streak';
import { api, useAction } from '../client';
import { PersonRow } from '../person-row';
import { Avatar, Button, ButtonLink } from '../ui';
import { dateNumber, firstName, since, useToday, weekday } from './dates';

const AWHILE = 14;
const back = (today: string, n: number) => toDay(Date.parse(`${today}T00:00:00Z`) - n * 86_400_000);

/** The last seven days and who was in them. */
export function Week({ friends }: { friends: Friend[] }) {
  const today = useToday();
  const days = Array.from({ length: 7 }, (_, i) => back(today, 6 - i)).map((day) => ({ day, who: friends.filter((f) => f.days.includes(day)) }));
  const seen = friends.filter((f) => f.days.some((d) => daysBetween(d, today) < 7)).length;
  return (
    <section className="tone-sun toned rounded-[2rem] p-5">
      <h2 className="text-balance text-3xl font-extrabold leading-none tracking-tight">{seen ? `You’ve been with ${seen} ${seen === 1 ? 'friend' : 'friends'} this week.` : 'Nobody yet this week. Who’s around?'}</h2>
      <ol className="mt-5 grid grid-cols-7 gap-1.5">
        {days.map(({ day, who }) => (
          <li key={day} className="grid justify-items-center gap-1.5 text-xs font-bold">
            <span aria-hidden="true" className={day === today ? '' : 'opacity-60'}>{day === today ? 'Today' : weekday(day)}</span>
            {who.length ? (
              <span className="relative"><Avatar person={who[0]!} className="size-11 text-sm outline-2 outline-coal" />{who.length > 1 && <span aria-hidden="true" className="absolute -bottom-1 -right-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-coal px-1 text-[0.7rem] text-white">+{who.length - 1}</span>}</span>
            ) : <span aria-hidden="true" className="grid size-11 place-items-center rounded-full border-2 border-dashed border-coal/25 text-coal/45">{dateNumber(day)}</span>}
            <span className="sr-only">{day === today ? 'Today' : weekday(day)}: {who.length ? who.map((w) => w.name).join(', ') : 'nobody'}</span>
          </li>
        ))}
      </ol>
      <ButtonLink href="/scan" className="mt-5 h-14 w-full !bg-coal text-lg !text-white"><Camera className="size-5" /> Take a selfie together</ButtonLink>
    </section>
  );
}

function Wave({ friend }: { friend: Friend }) {
  const [sent, setSent] = useState(friend.waved);
  const { run, busy, toast } = useAction();
  const first = firstName(friend.name);
  if (sent) return <span className="px-3 text-sm font-semibold text-muted">Waved</span>;
  return <Button size="sm" variant="soft" busy={busy} aria-label={`Wave at ${first}`} onClick={() => run(async () => { await api('POST', `/api/waves/${friend.id}`); setSent(true); toast(`${first} will see that you waved`); })}><Hand className="size-4" /> Wave</Button>;
}

const line = (f: Friend, today: string) => (f.days.length ? `${f.days.length} ${f.days.length === 1 ? 'day' : 'days'} together · last ${since(f.days[0]!, today)}` : 'No days together yet');

/** Friends you've seen before, but not lately. Longest gap first. */
export function Awhile({ friends, max = 3 }: { friends: Friend[]; max?: number }) {
  const today = useToday();
  const list = friends.filter((f) => f.days[0] && daysBetween(f.days[0], today) >= AWHILE).sort((a, b) => a.days[0]!.localeCompare(b.days[0]!)).slice(0, max);
  if (!list.length) return null;
  return (
    <section>
      <h2 className="mb-3 text-xl font-extrabold">It’s been a while</h2>
      <ul className="overflow-hidden rounded-3xl bg-card">{list.map((f) => <PersonRow key={f.id} person={f} href={`/u/${f.username}`} detail={`Last together ${since(f.days[0]!, today)}`} action={<Wave friend={f} />} />)}</ul>
    </section>
  );
}

/** Everyone in your circles, most days together first. */
export function Friends({ friends }: { friends: Friend[] }) {
  const today = useToday();
  const list = [...friends].sort((a, b) => b.days.length - a.days.length);
  return <ul className="overflow-hidden rounded-3xl bg-card">{list.map((f) => <PersonRow key={f.id} person={f} href={`/u/${f.username}`} detail={line(f, today)} />)}</ul>;
}

export function DaysTogether({ name, days }: { name: string; days: string[] }) {
  const today = useToday();
  return (
    <p className="tone-sun toned rounded-3xl px-5 py-4">
      <span className="font-display text-2xl font-extrabold leading-tight">{days.length} {days.length === 1 ? 'day' : 'days'} together</span>
      <span className="block font-medium">You last saw {name} {since(days[0]!, today)}.</span>
    </p>
  );
}

export function Run({ days }: { days: string[] }) {
  const today = useToday();
  const run = weeksInARow(days, today);
  return run > 1 ? <span className="block">{run} weeks in a row</span> : null;
}

/** When a circle met over the last twelve weeks. Says nothing about who was there. */
export function CircleWeeks({ days }: { days: string[] }) {
  const today = useToday();
  const run = weeksInARow(days, today);
  const met = new Set(days.map(weekOf));
  const weeks = Array.from({ length: 12 }, (_, i) => met.has(weekOf(today) - 11 + i));
  return (
    <section className="rounded-3xl bg-card p-5">
      <h2 className="text-2xl font-extrabold tracking-tight">{run > 1 ? `${run} weeks in a row` : days.length ? `Last got together ${since(days[0]!, today)}` : 'Not met up yet'}</h2>
      <p role="img" aria-label={`Got together in ${weeks.filter(Boolean).length} of the last 12 weeks`} className="mt-3 flex gap-1.5">{weeks.map((on, i) => <span key={i} className={`h-9 flex-1 rounded-lg ${on ? 'tone-sun toned' : 'bg-sunk'} ${i === 11 && !on ? 'outline-2 -outline-offset-2 outline-dashed outline-muted/50' : ''}`} />)}</p>
      <p className="mt-2 flex justify-between text-sm text-muted"><span>12 weeks ago</span><span>This week</span></p>
    </section>
  );
}

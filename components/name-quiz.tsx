'use client';

import { useCallback, useEffect, useState } from 'react';
import { avatarUrl, Button, ButtonLink } from './ui';

type Face = { id: string; name: string; headline: string; avatar_id: string };
type Round = { queue: Face[]; choices: Face[]; picked: string | null; right: number; missed: Set<string> };

const shuffle = <T,>(list: T[]) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
};
const choicesFor = (face: Face, all: Face[]) => shuffle([face, ...shuffle(all.filter((f) => f.id !== face.id && f.name !== face.name)).slice(0, 3)]);

/** Names you miss come back a few faces later, until you've got everyone. */
export function NameQuiz({ people, back }: { people: Face[]; back: string }) {
  const [round, setRound] = useState<Round | null>(null);
  const deal = useCallback(() => {
    const queue = shuffle(people);
    setRound({ queue, choices: choicesFor(queue[0]!, people), picked: null, right: 0, missed: new Set() });
  }, [people]);
  // Shuffled after mount, so the server and browser agree on the first render.
  useEffect(() => {
    const timer = setTimeout(deal);
    return () => clearTimeout(timer);
  }, [deal]);

  const face = round?.queue[0];
  const pick = useCallback((id: string) => setRound((r) => {
    if (!r || r.picked || !r.queue[0]) return r;
    const correct = id === r.queue[0].id;
    return { ...r, picked: id, right: r.right + (correct ? 1 : 0), missed: correct ? r.missed : new Set(r.missed).add(r.queue[0].id) };
  }), []);
  const next = useCallback(() => setRound((r) => {
    if (!r?.picked) return r;
    const [current, ...rest] = r.queue;
    if (r.picked !== current!.id) rest.splice(Math.min(3, rest.length), 0, current!);
    return { ...r, queue: rest, picked: null, choices: rest[0] ? choicesFor(rest[0], people) : [] };
  }), [people]);

  useEffect(() => {
    if (!round?.picked) return;
    if (round.picked !== round.queue[0]?.id) return;
    const timer = setTimeout(next, 900);
    return () => clearTimeout(timer);
  }, [round, next]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const choice = round?.choices[Number(e.key) - 1];
      if (choice) pick(choice.id);
    };
    addEventListener('keydown', onKey);
    return () => removeEventListener('keydown', onKey);
  }, [round, pick]);

  if (!round) return <div className="mx-auto aspect-square w-full max-w-xs animate-pulse rounded-[2.5rem] bg-sunk" />;
  if (!face) {
    const first = people.length - round.missed.size;
    return (
      <div className="tone-leaf toned animate-slap rounded-[2rem] p-8 text-center">
        <h2 className="text-4xl font-extrabold tracking-tight">{round.missed.size === 0 ? 'You know everyone!' : 'Everyone learned'}</h2>
        <p className="mt-2 text-lg font-medium">{first} of {people.length} right first time.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2"><Button onClick={deal} className="!bg-coal !text-white">Play again</Button><ButtonLink href={back} variant="ghost" className="!text-coal hover:!bg-black/10">Done</ButtonLink></div>
      </div>
    );
  }
  const wrong = round.picked && round.picked !== face.id;
  return (
    <div className="mx-auto grid max-w-sm gap-5">
      <div role="progressbar" aria-label="Names learned" aria-valuemin={0} aria-valuemax={people.length} aria-valuenow={round.right} className="h-2.5 overflow-hidden rounded-full bg-sunk"><div className="h-full rounded-full bg-leaf transition-[width] duration-500" style={{ width: `${(round.right / people.length) * 100}%` }} /></div>
      <img key={`${face.id}-${round.queue.length}`} src={avatarUrl(face.avatar_id)} alt="Someone in this circle" className="animate-rise aspect-square w-full rounded-[2.5rem] bg-sunk object-cover" />
      <div className="grid gap-2">
        {round.choices.map((c, i) => {
          const state = !round.picked ? 'bg-card hover:bg-sunk' : c.id === face.id ? 'tone-leaf toned' : c.id === round.picked ? 'tone-tomato toned' : 'bg-card opacity-45';
          return <button key={c.id} type="button" disabled={!!round.picked} onClick={() => pick(c.id)} className={`flex h-14 items-center gap-3 rounded-2xl px-5 text-left font-display text-lg font-bold transition-colors ${state}`}><span className="hidden text-sm opacity-50 lg:inline" aria-hidden="true">{i + 1}</span>{c.name}</button>;
        })}
      </div>
      <div aria-live="polite" className="min-h-24 text-center">
        {round.picked && <p className="text-muted">{wrong ? <>This is <strong className="text-ink">{face.name}</strong>.</> : 'That’s right.'} {face.headline}</p>}
        {wrong && <Button className="mt-3" autoFocus onClick={next}>Got it, next</Button>}
      </div>
    </div>
  );
}

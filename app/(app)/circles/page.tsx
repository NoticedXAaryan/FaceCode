import { Peek } from '@/components/buddy';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { Avatar, ButtonLink, Empty, PageTitle } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { getMyCircles } from '@/lib/circles';
import { ending } from '@/lib/time';

export const metadata = { title: 'Circles' };

export default async function Page() {
  const user = await requireUser('/circles');
  const circles = await getMyCircles(user.id);
  return (
    <>
      <PageTitle action={circles.length > 0 && <ButtonLink href="/circles/new" size="sm"><Plus className="size-5" /> New circle</ButtonLink>}>Circles</PageTitle>
      {!user.has_face && circles.length > 0 && (
        <Link href="/me/face" className="tone-sun toned mb-4 flex items-center justify-between gap-4 rounded-3xl p-5">
          <span><strong className="block font-display text-lg">Add your face</strong>So people here can recognise you, and you can recognise them.</span>
          <span className="rounded-full bg-coal px-4 py-2.5 font-display font-bold text-white">Add</span>
        </Link>
      )}
      {circles.length === 0 ? (
        <Empty tone="violet" art={<Peek who={['maya', 'otis', 'sam']} />} title="Start your first circle" action={<ButtonLink href="/circles/new">Create a circle</ButtonLink>}>
          A circle is any group that wants to know each other’s names: a class, a club, a new team, a party. Got an invite? Open the link or scan its code.
        </Empty>
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2">
          {circles.map((c) => {
            const when = ending(c.ends_at, c.ended);
            return (
              <li key={c.id}>
                <Link href={`/circles/${c.id}`} className={`tone-${c.color} toned flex h-full min-h-44 flex-col justify-between gap-6 rounded-3xl p-5 transition-transform hover:-rotate-1 active:scale-[0.98] ${c.ended ? 'opacity-60 grayscale' : ''}`}>
                  <span className="flex items-start justify-between gap-3">
                    <span className="font-display text-2xl font-extrabold leading-tight">{c.name}</span>
                    <span className="text-3xl" aria-hidden="true">{c.emoji}</span>
                  </span>
                  <span className="flex items-center justify-between gap-2 text-sm font-semibold">
                    <span className="flex -space-x-2.5">{c.faces.map((f, i) => <Avatar key={i} person={f} className="size-9 text-xs outline-2 outline-[var(--tone)]" />)}</span>
                    <span className="text-right">{c.members === 1 ? 'Just you' : `${c.members} people`}{when && <span className="block opacity-80">{when}</span>}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

import { Peek } from '@/components/buddy';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { Avatar, ButtonLink, Empty } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { MomentList } from '@/components/moments/list';
import { Awhile, Run, Week } from '@/components/moments/together';
import { getCircleDays, getFriends, getMoments } from '@/lib/moments';
import { PhotoShelf } from '@/components/photos/shelf';
import { countPhotos, getPhotos } from '@/lib/photos';
import { getMyCircles } from '@/lib/circles';
import { ending } from '@/lib/time';

export const metadata = { title: 'Home' };

export default async function Page() {
  const user = await requireUser('/circles');
  const [circles, friends, moments, counts, ofMe, forAll] = await Promise.all([
    getMyCircles(user.id), getFriends(user.id), getMoments(user.id, { limit: 4 }),
    countPhotos(user.id), getPhotos(user.id, { tab: 'you', limit: 4 }), getPhotos(user.id, { tab: 'everyone', limit: 4 }),
  ]);
  const days = new Map(await Promise.all(circles.map(async (c) => [c.id, await getCircleDays(c.id)] as const)));
  return (
    <div className="grid gap-7">
      <h1 className="text-4xl font-extrabold tracking-tight">Hi {user.name.split(' ')[0]}</h1>
      {moments.some((m) => !m.confirmed) && <MomentList moments={moments.filter((m) => !m.confirmed)} />}
      <PhotoShelf path="/photos" counts={counts} you={ofMe} everyone={forAll} hasFace={user.has_face} />
      {friends.length > 0 && <Week friends={friends} />}
      {!user.has_face && circles.length > 0 && (
        <Link href="/me/face" className="flex items-center justify-between gap-4 rounded-3xl bg-card p-5">
          <span><strong className="block font-display text-lg">Add your face</strong>Then photos of you find you, as soon as anyone adds them.</span>
          <span className="rounded-full bg-action px-4 py-2.5 font-display font-bold text-on-action">Add</span>
        </Link>
      )}
      {circles.length === 0 ? (
        <Empty tone="violet" art={<Peek who={['maya', 'otis', 'sam']} />} title="Start your first circle" action={<ButtonLink href="/circles/new">Create a circle</ButtonLink>}>
          A trip, a party, your flatmates. Invite them, and everyone drops in the photos they took. Each person gets theirs straight away. Got an invite? Open its link.
        </Empty>
      ) : (
        <>
        <Awhile friends={friends} />
        <section>
        <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-xl font-extrabold">Circles</h2><span className="flex gap-2">{friends.length > 0 && <ButtonLink href="/people" size="sm" variant="ghost">People</ButtonLink>}<ButtonLink href="/circles/new" size="sm" variant="soft"><Plus className="size-5" /> New circle</ButtonLink></span></div>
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
                    <span className="text-right">{c.members === 1 ? 'Just you' : `${c.members} people`}{when ? <span className="block opacity-80">{when}</span> : <Run days={days.get(c.id) ?? []} />}</span>
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
        </section>
        {moments.some((m) => m.confirmed) && (
          <section>
            <div className="mb-3 flex items-center justify-between gap-3"><h2 className="text-xl font-extrabold">Lately</h2><ButtonLink href="/moments" size="sm" variant="soft">All moments</ButtonLink></div>
            <MomentList moments={moments.filter((m) => m.confirmed).slice(0, 3)} />
          </section>
        )}
        </>
      )}
    </div>
  );
}

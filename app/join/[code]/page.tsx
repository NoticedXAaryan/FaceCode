import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { JoinButton } from '@/components/join-button';
import { Logo } from '@/components/logo';
import { ButtonLink } from '@/components/ui';
import { currentUser } from '@/lib/auth';
import { getInvite } from '@/lib/circles';
import { ending } from '@/lib/time';

export async function generateMetadata({ params }: PageProps<'/join/[code]'>): Promise<Metadata> {
  const circle = await getInvite((await params).code, null);
  return { title: circle ? `Join ${circle.name}` : 'Invite', description: circle?.photos ? `${circle.photos} photos are waiting. Join and get the ones you’re in.` : 'Everyone drops in their photos. You get the ones you’re in.', robots: { index: false }, referrer: 'no-referrer' };
}

export default async function Page({ params }: PageProps<'/join/[code]'>) {
  const { code } = await params;
  const user = await currentUser();
  const circle = await getInvite(code, user?.id ?? null);
  if (circle?.joined) redirect(`/circles/${circle.id}`);
  if (!circle || circle.ended) {
    return (
      <main className="mx-auto grid min-h-dvh max-w-md content-center justify-items-center gap-4 px-5 text-center">
        <Logo />
        <h1 className="mt-6 text-4xl font-extrabold tracking-tight">{circle ? 'This circle has ended' : 'This invite doesn’t work any more'}</h1>
        <p className="text-muted">{circle ? 'New people can’t join it.' : 'It may have been replaced. Ask whoever sent it for a new one.'}</p>
        <ButtonLink href={user ? '/circles' : '/'} variant="soft">{user ? 'Go to my circles' : 'What is FaceCode?'}</ButtonLink>
      </main>
    );
  }
  const next = encodeURIComponent(`/join/${code}`);
  const when = ending(circle.ends_at, false);
  return (
    <main className={`tone-${circle.color} toned grid min-h-dvh place-items-center p-5`}>
      <div className="w-full max-w-md">
        <p className="mb-6 flex justify-center"><Link href="/"><Logo /></Link></p>
        <div className="animate-slap rounded-[2rem] bg-card p-7 text-center text-ink">
          <p className="text-6xl" aria-hidden="true">{circle.emoji}</p>
          <p className="mt-4 text-muted">{circle.host ? `${circle.host} invited you to` : 'You’re invited to'}</p>
          <h1 className="mt-1 text-5xl font-extrabold leading-none tracking-tight">{circle.name}</h1>
          {circle.description && <p className="mt-3 text-pretty">{circle.description}</p>}
          {circle.photos > 0 && <p className="tone-sun toned mt-5 rounded-2xl px-4 py-3 text-pretty font-display text-xl font-bold leading-snug">{circle.photos === 1 ? 'There’s a photo here already.' : `${circle.photos} photos are here already.`} {user?.has_face ? 'Join to get the ones you’re in.' : 'Scan your face to get the ones you’re in.'}</p>}
          <p className="mt-4 text-sm font-semibold text-muted">{circle.members === 1 ? '1 person' : `${circle.members} people`}{when && ` · ${when}`}</p>
          <div className="mt-6 grid gap-2">
            {user?.username ? <JoinButton code={code} hasFace={user.has_face} /> : user ? <ButtonLink href={`/welcome?next=${next}`}>Finish your card to join</ButtonLink> : <><ButtonLink href={`/signup?next=${next}`}>{circle.photos ? 'Join and get my photos' : 'Create your card to join'}</ButtonLink><ButtonLink href={`/login?next=${next}`} variant="ghost">I have an account</ButtonLink></>}
          </div>
        </div>
        <p className="mx-auto mt-5 max-w-sm text-pretty text-center text-sm font-medium">People in this circle will see your card. If you’ve added your face, photos they add can find you, until you leave or switch it off.</p>
      </div>
    </main>
  );
}

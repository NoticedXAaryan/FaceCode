import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { AppFrame } from '@/components/app-frame';
import { Logo } from '@/components/logo';
import { PersonCard } from '@/components/person-card';
import { ButtonLink } from '@/components/ui';
import { currentUser } from '@/lib/auth';
import { getCard } from '@/lib/people';

/** Describes only what a signed-out visitor may see: link previews are public. */
export async function generateMetadata({ params }: PageProps<'/u/[username]'>): Promise<Metadata> {
  const card = await getCard(null, (await params).username);
  return { title: card?.name ?? 'Card', description: card ? card.headline || `${card.name} on FaceCode` : undefined, robots: { index: false, follow: false } };
}

export default async function Page({ params }: PageProps<'/u/[username]'>) {
  const { username } = await params;
  const user = await currentUser();
  if (user?.username && user.username === username.toLowerCase()) redirect('/me');
  const card = await getCard(user?.id ?? null, username);
  const next = encodeURIComponent(`/u/${username}`);

  const body = card ? (
    <PersonCard key={card.id + card.connection} card={card} signedIn={!!user?.username} />
  ) : (
    <div className="grid justify-items-center gap-4 py-16 text-center">
      <h1 className="text-4xl font-extrabold tracking-tight">This card isn’t available</h1>
      <p className="max-w-sm text-pretty text-muted">It may be private, or the address may be wrong.{!user && ' If you share a circle with them, sign in to see it.'}</p>
      {user ? <ButtonLink href="/circles" variant="soft">Go to my circles</ButtonLink> : <ButtonLink href={`/login?next=${next}`}>Sign in</ButtonLink>}
    </div>
  );
  if (user?.username) return <AppFrame user={user}><div className="mx-auto max-w-md">{body}</div></AppFrame>;
  return (
    <main className="mx-auto max-w-md px-4 pb-12 pt-6">
      <Link href="/" className="mb-6 inline-block"><Logo /></Link>
      {body}
      {card && !user && <div className="mt-6 rounded-3xl bg-card p-6 text-center"><h2 className="text-xl font-extrabold">Want a card like this?</h2><p className="mt-1 text-muted">Free, and private unless you say otherwise.</p><ButtonLink href="/signup" className="mt-4">Make mine</ButtonLink></div>}
    </main>
  );
}

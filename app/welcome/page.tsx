import { redirect } from 'next/navigation';
import { Logo } from '@/components/logo';
import { Welcome } from '@/components/welcome';
import { currentUser } from '@/lib/auth';
import { safeNext } from '@/lib/validation';

export const metadata = { title: 'Set up your card', robots: { index: false } };

export default async function Page({ searchParams }: PageProps<'/welcome'>) {
  const next = safeNext((await searchParams).next);
  const user = await currentUser();
  if (!user) redirect(`/signup?next=${encodeURIComponent(next)}`);
  if (user.username && user.has_face) redirect(next);
  return (
    <main className="mx-auto max-w-md px-5 pb-12 pt-6">
      <Logo />
      <Welcome user={user} next={next} />
    </main>
  );
}

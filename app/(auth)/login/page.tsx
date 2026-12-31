import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth-form';
import { currentUser } from '@/lib/auth';
import { googleEnabled } from '@/lib/env';
import { safeNext } from '@/lib/validation';

export const metadata = { title: 'Sign in' };

export default async function Page({ searchParams }: PageProps<'/login'>) {
  const params = await searchParams;
  const next = safeNext(params.next);
  if (await currentUser()) redirect(next);
  return <AuthForm mode="login" next={next} google={googleEnabled()} problem={params.error === 'google' ? 'Google sign-in didn’t finish. Try again, or use your email.' : undefined} />;
}

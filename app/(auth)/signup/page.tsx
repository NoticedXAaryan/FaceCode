import { redirect } from 'next/navigation';
import { AuthForm } from '@/components/auth-form';
import { currentUser } from '@/lib/auth';
import { googleEnabled } from '@/lib/env';
import { safeNext } from '@/lib/validation';

export const metadata = { title: 'Create your account' };

export default async function Page({ searchParams }: PageProps<'/signup'>) {
  const params = await searchParams;
  const next = safeNext(params.next);
  if (await currentUser()) redirect(next);
  return <AuthForm mode="signup" next={next} google={googleEnabled()} name={typeof params.name === 'string' ? params.name.slice(0, 50) : ''} />;
}

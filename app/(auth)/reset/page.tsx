import type { Metadata } from 'next';
import { ResetForm } from '@/components/auth-form';

// The address holds a one-time secret, so don't pass it on to anywhere.
export const metadata: Metadata = { title: 'Choose a new password', referrer: 'no-referrer' };

export default async function Page({ searchParams }: PageProps<'/reset'>) {
  const { token } = await searchParams;
  return <ResetForm token={typeof token === 'string' ? token : ''} />;
}

import type { Metadata } from 'next';
import { VerifyForm } from '@/components/auth-form';

// The address holds a one-time secret, so don't pass it on to anywhere.
export const metadata: Metadata = { title: 'Confirm your email', referrer: 'no-referrer' };

export default async function Page({ searchParams }: PageProps<'/verify'>) {
  const { token } = await searchParams;
  return <VerifyForm token={typeof token === 'string' ? token : ''} />;
}

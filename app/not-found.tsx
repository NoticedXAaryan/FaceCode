import { Logo } from '@/components/logo';
import { ButtonLink } from '@/components/ui';

export const metadata = { title: 'Not found' };

export default function NotFound() {
  return (
    <main className="mx-auto grid min-h-[80dvh] max-w-md content-center justify-items-center gap-4 px-5 text-center">
      <Logo />
      <h1 className="mt-6 text-4xl font-extrabold tracking-tight">We can’t place this page</h1>
      <p className="text-muted">It may have been removed, or you may not have access to it.</p>
      <ButtonLink href="/circles">Go to my circles</ButtonLink>
    </main>
  );
}

import Link from 'next/link';
import type { ReactNode } from 'react';
import { currentUser } from '@/lib/auth';
import { operator } from '@/lib/env';
import { Logo } from '../logo';
import { buttonClass } from '../ui';

export function SiteHeader({ signedIn }: { signedIn: boolean }) {
  return (
    <header className="mx-auto flex w-full max-w-7xl items-center gap-2 px-5 py-4 sm:px-8">
      <Link href="/" aria-label="FaceCode home"><Logo /></Link>
      <nav aria-label="Site" className="ml-auto hidden gap-1 font-semibold md:flex">
        {[['/#how', 'How it works'], ['/#privacy', 'Privacy'], ['/#questions', 'Questions']].map(([href, label]) => <a key={href} href={href} className="rounded-full px-4 py-2 hover:bg-black/8">{label}</a>)}
      </nav>
      <div className="ml-auto flex items-center gap-1 md:ml-4">
        {signedIn ? <Link href="/circles" className={buttonClass({ size: 'sm' }, '!bg-coal !text-white')}>Open FaceCode</Link> : (
          <>
            <Link href="/login" className={buttonClass({ size: 'sm', variant: 'ghost' }, '!px-3 !text-inherit hover:!bg-black/8')}>Sign in</Link>
            <Link href="/signup" className={buttonClass({ size: 'sm' }, '!bg-coal !text-white')}>Get started</Link>
          </>
        )}
      </div>
    </header>
  );
}

export function SiteFooter() {
  return (
    <footer className="bg-coal text-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-6 px-5 py-10 sm:px-8">
        <Logo />
        <nav aria-label="Footer" className="flex flex-wrap gap-6 font-semibold text-white/75"><Link href="/privacy" className="hover:text-white">Privacy</Link><Link href="/terms" className="hover:text-white">Terms</Link><Link href="/login" className="hover:text-white">Sign in</Link></nav>
      </div>
      <p aria-hidden="true" className="overflow-hidden whitespace-nowrap text-center font-display text-[23.500vw] font-extrabold leading-[0.72] tracking-tighter text-white/6">FaceCode</p>
    </footer>
  );
}

/** Long-form pages: privacy and terms. */
export async function Prose({ title, intro, updated, children }: { title: string; intro: ReactNode; updated: string; children: ReactNode }) {
  return (
    <>
      <div className="tone-sun toned">
        <SiteHeader signedIn={!!(await currentUser())} />
        <div className="mx-auto max-w-3xl px-5 pb-14 pt-10 sm:pt-16">
          <h1 className="text-6xl font-extrabold leading-[0.92] tracking-tight sm:text-8xl">{title}</h1>
          <p className="mt-5 max-w-2xl text-pretty text-xl font-medium leading-snug sm:text-2xl">{intro}</p>
        </div>
      </div>
      <main className="mx-auto max-w-3xl px-5 pb-24 pt-4 text-lg [&_a]:font-semibold [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mt-12 [&_h2]:text-3xl [&_h2]:font-extrabold [&_h2]:tracking-tight [&_li]:mt-2 [&_p]:mt-3 [&_p]:max-w-prose [&_p]:text-pretty [&_p]:leading-relaxed [&_ul]:mt-3 [&_ul]:max-w-prose [&_ul]:list-disc [&_ul]:pl-6">
        {children}
        <p className="!mt-14 text-base text-muted">Last updated {updated}.</p>
      </main>
      <SiteFooter />
    </>
  );
}

export function Contact() {
  const { name, email } = operator();
  return <>{name}{email && <> (<a href={`mailto:${email}`}>{email}</a>)</>}</>;
}

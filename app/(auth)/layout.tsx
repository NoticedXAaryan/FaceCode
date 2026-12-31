import Link from 'next/link';
import { Logo } from '@/components/logo';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <aside className="tone-sun toned hidden flex-col justify-between p-12 lg:flex">
        <Link href="/"><Logo /></Link>
        <p className="font-display text-7xl font-extrabold leading-[0.92] tracking-tighter xl:text-8xl">Never blank on a name again.</p>
        <p className="max-w-sm text-lg font-medium">Works only inside circles you’ve chosen to join. Strangers can’t look you up.</p>
      </aside>
      <main className="mx-auto flex w-full max-w-md flex-col px-5 pb-10 pt-6 sm:pt-10 lg:justify-center">
        <Link href="/" className="mb-10 self-start lg:hidden"><Logo /></Link>
        {children}
      </main>
    </div>
  );
}

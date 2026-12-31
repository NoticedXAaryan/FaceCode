import { Peek } from '@/components/buddy';
import Link from 'next/link';
import { Logo } from '@/components/logo';

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[1fr_1.1fr]">
      <aside className="tone-sun toned sticky top-0 hidden h-dvh flex-col overflow-hidden px-12 pt-12 lg:flex">
        <Link href="/" className="self-start"><Logo /></Link>
        <p className="mt-10 font-display text-[clamp(3.500rem,min(6.5vw,12svh),7rem)] font-extrabold leading-[0.9] tracking-tighter">Never blank on a name again.</p>
        <p className="mt-5 max-w-sm text-lg font-medium">Works only inside circles you’ve chosen to join. Strangers can’t look you up.</p>
        <Peek who={['leo', 'maya', 'yuki']} className="-mx-12 mt-auto h-[31svh]" />
      </aside>
      <main className="mx-auto flex w-full max-w-md flex-col px-5 pb-10 pt-6 sm:pt-10 lg:justify-center">
        <Link href="/" className="mb-10 self-start lg:hidden"><Logo /></Link>
        {children}
      </main>
    </div>
  );
}

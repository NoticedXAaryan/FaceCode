'use client';

import { Bell, House, ImagePlus, Images, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { Color } from '@/lib/constants';
import { api } from './client';
import { Logo } from './logo';
import { UploadStatus } from './photos/status';
import { Avatar } from './ui';

type Me = { name: string; color: Color; avatar_id: string | null };

/** Tab bar on phones, side rail on larger screens. */
export function Shell({ me, unread: initial, children }: { me: Me; unread: number; children: React.ReactNode }) {
  const path = usePathname();
  const [polled, setPolled] = useState<number | null>(null);
  useEffect(() => {
    const check = () => document.visibilityState === 'visible' && api<{ unread: number }>('GET', '/api/notifications').then((r) => setPolled(r.unread)).catch(() => {});
    const timer = setInterval(check, 45_000);
    return () => clearInterval(timer);
  }, []);
  const unread = path === '/activity' ? 0 : (polled ?? initial);
  const on = (href: string) => path === href || path.startsWith(`${href}/`);

  const item = (href: string, label: string, Icon: LucideIcon | null) => (
    <Link
      href={href}
      aria-current={on(href) ? 'page' : undefined}
      className="group flex flex-1 flex-col items-center justify-center gap-1 rounded-2xl text-xs font-semibold text-muted aria-[current=page]:text-ink lg:h-13 lg:flex-none lg:flex-row lg:justify-start lg:gap-3.5 lg:px-4 lg:text-base lg:hover:bg-sunk lg:aria-[current=page]:bg-sunk"
    >
      <span className="relative">
        {Icon ? <Icon className="size-6 group-aria-[current=page]:stroke-[2.6]" aria-hidden="true" /> : <Avatar person={me} className={`size-6 text-[0.6rem] ${on(href) ? 'outline-2 outline-offset-2 outline-ink' : ''}`} />}
        {href === '/activity' && unread > 0 && <span className="absolute -right-2 -top-1.5 grid h-5 min-w-5 place-items-center rounded-full bg-tomato px-1 text-[0.7rem] font-bold text-coal"><span aria-hidden="true">{unread > 9 ? '9+' : unread}</span><span className="sr-only">{unread} new</span></span>}
      </span>
      {label}
    </Link>
  );

  return (
    <div className="lg:pl-64">
      <nav aria-label="Main" className={`${on('/scan') ? 'max-lg:hidden' : ''} fixed inset-x-0 bottom-0 z-40 flex h-[calc(env(safe-area-inset-bottom)+4.75rem)] items-stretch gap-1 border-t bg-card px-2 pb-[env(safe-area-inset-bottom)] lg:inset-y-0 lg:right-auto lg:h-auto lg:w-64 lg:flex-col lg:border-r lg:border-t-0 lg:p-4`}>
        <Link href="/circles" className="mb-6 hidden px-3 pt-2 lg:block"><Logo /></Link>
        {item('/circles', 'Home', House)}
        {item('/photos', 'Photos', Images)}
        <Link href="/add" aria-current={on('/add') ? 'page' : undefined} className="tone-sun toned relative -top-4 mx-1 grid size-[4.25rem] shrink-0 place-items-center rounded-full border-[5px] border-bg font-display font-bold transition active:scale-95 lg:static lg:order-first lg:mx-0 lg:mb-3 lg:mt-0 lg:flex lg:h-14 lg:w-full lg:justify-center lg:gap-2.5 lg:border-0 lg:text-lg lg:[&]:order-none">
          <ImagePlus className="size-8 lg:size-6" aria-hidden="true" /><span className="sr-only lg:not-sr-only">Add photos</span>
        </Link>
        {item('/activity', 'Activity', Bell)}
        {item('/me', 'Me', null)}
      </nav>
      <UploadStatus />
      <main className="mx-auto max-w-2xl px-4 pb-32 pt-[calc(env(safe-area-inset-top)+1.25rem)] sm:px-6 lg:pb-16 lg:pt-10">{children}</main>
    </div>
  );
}

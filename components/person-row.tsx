import Link from 'next/link';
import type { ReactNode } from 'react';
import type { Person } from '@/lib/people';
import { Avatar } from './ui';

export function PersonRow({ person, href, detail, suffix, badge, action }: { person: Pick<Person, 'name' | 'headline' | 'color' | 'avatar_id'>; href: string; detail?: ReactNode; suffix?: string; badge?: string | null; action?: ReactNode }) {
  const line = detail ?? person.headline;
  return (
    <li className="flex items-center border-b pr-2 last:border-0">
      <Link href={href} className="flex min-h-18 min-w-0 flex-1 items-center gap-3.5 px-4 py-3 transition-colors hover:bg-sunk/50">
        <Avatar person={person} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-2"><span className="truncate font-display text-lg font-bold leading-tight">{person.name} {suffix && <span className="font-medium text-muted">{suffix}</span>}</span>{badge && <span className="rounded-full bg-sunk px-2.5 py-0.5 text-xs font-bold">{badge}</span>}</span>
          {line && <span className="block truncate text-sm text-muted">{line}</span>}
        </span>
      </Link>
      {action}
    </li>
  );
}

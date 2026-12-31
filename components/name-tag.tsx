import type { ReactNode } from 'react';
import type { Color } from '@/lib/constants';
import { Avatar } from './ui';

type Props = { person: { name: string; headline?: string; color: Color; avatar_id: string | null; username?: string }; greeting?: string; children?: ReactNode };

/** The sticker everyone wears. The biggest thing on it is always the name. */
export function NameTag({ person, greeting = 'Hello, I’m', children }: Props) {
  const longest = Math.max(...person.name.split(' ').map((w) => w.length));
  const size = longest > 11 ? 'text-3xl' : longest > 8 ? 'text-4xl' : 'text-5xl';
  return (
    <div className={`tone-${person.color} toned rounded-[2rem] p-2.5`}>
      <div className="flex items-center justify-between gap-3 px-4 pb-3 pt-2">
        <p className="font-display text-lg font-bold">{greeting}</p>
        {person.username && <p className="truncate text-sm font-semibold opacity-80">@{person.username}</p>}
      </div>
      <div className="rounded-[1.5rem] bg-card p-5 text-ink">
        <div className="flex items-start gap-4">
          <div className="min-w-0 flex-1">
            <h2 className={`${size} font-extrabold leading-[0.95] tracking-tight`}>{person.name || 'Your name'}</h2>
            {person.headline && <p className="mt-2 text-pretty text-muted">{person.headline}</p>}
          </div>
          <Avatar person={person} className="size-20 text-2xl" />
        </div>
        {children}
      </div>
    </div>
  );
}

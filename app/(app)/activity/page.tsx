import { Peek } from '@/components/buddy';
import Link from 'next/link';
import { MarkRead } from '@/components/mark-read';
import { Avatar, Empty, PageTitle } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { getNotifications, type Notification } from '@/lib/people';
import { ago } from '@/lib/time';

export const metadata = { title: 'Activity' };

const say = (n: Notification) =>
  ({
    recognised: <>recognised you{n.circle && <> in <b>{n.circle}</b></>}</>,
    request: n.pending ? <>wants to connect</> : <>asked to connect</>,
    accepted: <>accepted your request</>,
    joined: <>joined <b>{n.circle}</b></>,
  })[n.type];

export default async function Page() {
  const user = await requireUser('/activity');
  const items = await getNotifications(user.id);
  return (
    <>
      <PageTitle>Activity</PageTitle>
      <MarkRead when={items.some((n) => n.unread)} />
      {items.length === 0 ? (
        <Empty tone="teal" art={<Peek who={['yuki']} />} title="Nothing yet">Whenever someone recognises you, you’ll see it here. Connection requests and new circle members show up too.</Empty>
      ) : (
        <ul className="overflow-hidden rounded-3xl bg-card">
          {items.map((n) => (
            <li key={n.id} className="border-b last:border-0">
              <Link href={`/u/${n.username}`} className="flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-sunk/50">
                <Avatar person={n} />
                <p className="min-w-0 flex-1 text-pretty"><b>{n.name}</b> {say(n)} <span className="whitespace-nowrap text-sm text-muted">{ago(n.created_at)}</span></p>
                {n.type === 'request' && n.pending ? <span className="rounded-full bg-action px-4 py-2 font-display text-sm font-bold text-on-action">Answer</span> : n.unread && <span className="size-3 rounded-full bg-tomato"><span className="sr-only">New</span></span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

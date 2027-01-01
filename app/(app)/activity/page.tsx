import { Peek } from '@/components/buddy';
import Link from 'next/link';
import { MarkRead } from '@/components/mark-read';
import { Avatar, Empty, PageTitle } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { getNotifications, type Notification } from '@/lib/people';
import { longDay } from '@/lib/days';
import { ago } from '@/lib/time';

export const metadata = { title: 'Activity' };

const say = (n: Notification) =>
  ({
    recognised: <>took a selfie with you in it{n.circle && <> in <b>{n.circle}</b></>}</>,
    request: n.pending ? <>wants to connect</> : <>asked to connect</>,
    accepted: <>accepted your request</>,
    joined: <>joined <b>{n.circle}</b></>,
    moment: <>took a selfie with you{n.day && <> on <b>{longDay(n.day)}</b></>}. It counts</>,
    added: n.pending ? <>says you were together{n.day && <> on <b>{longDay(n.day)}</b></>}</> : <>added you to a moment</>,
    wave: <>waved at you. Time to meet up?</>,
    photos: <>added {n.count === 1 ? <b>a photo of you</b> : <b>{n.count} photos of you</b>}{n.circle && <> to {n.circle}</>}</>,
    album: <>added {n.count === 1 ? 'a photo' : `${n.count} photos`} for everyone{n.circle && <> in <b>{n.circle}</b></>}</>,
  })[n.type];

const where = (n: Notification) =>
  n.type === 'photos' || n.type === 'album' ? `/circles/${n.circle_id}/photos${n.type === 'album' ? '?tab=everyone' : ''}` : n.moment_id ? '/moments' : `/u/${n.username}`;

export default async function Page() {
  const user = await requireUser('/activity');
  const items = await getNotifications(user.id);
  return (
    <>
      <PageTitle>Activity</PageTitle>
      <MarkRead when={items.some((n) => n.unread)} />
      {items.length === 0 ? (
        <Empty tone="teal" art={<Peek who={['yuki']} />} title="Nothing yet">Photos of you, selfies you’re in, waves from friends and new people in your circles show up here.</Empty>
      ) : (
        <ul className="overflow-hidden rounded-3xl bg-card">
          {items.map((n) => (
            <li key={n.id} className="border-b last:border-0">
              <Link href={where(n)} className="flex items-center gap-3.5 px-4 py-3.5 transition-colors hover:bg-sunk/50">
                <Avatar person={n} />
                <p className="min-w-0 flex-1 text-pretty"><b>{n.name}</b> {say(n)} <span className="whitespace-nowrap text-sm text-muted">{ago(n.created_at)}</span></p>
                {n.pending ? <span className="rounded-full bg-action px-4 py-2 font-display text-sm font-bold text-on-action">Answer</span> : n.unread && <span className="size-3 rounded-full bg-tomato"><span className="sr-only">New</span></span>}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

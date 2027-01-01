import Link from 'next/link';
import type { ReactNode } from 'react';
import { ImagePlus } from 'lucide-react';
import type { User } from '@/lib/auth';
import { getCompanions } from '@/lib/moments';
import { countPhotos, getPhotos, type Tab } from '@/lib/photos';
import { Peek } from '../buddy';
import { ButtonLink, Empty, PageTitle } from '../ui';
import { Gallery } from './gallery';
import { SaveButton } from './save';

const TABS: [Tab, string][] = [['you', 'Of you'], ['everyone', 'For everyone'], ['added', 'Added by you']];
export const readTab = (value: unknown): Tab => TABS.find(([t]) => t === value)?.[0] ?? 'you';

/** Photos in one circle, or in all of them. */
export async function PhotosPage({ user, tab, title, back, path, circle }: { user: User; tab: Tab; title: string; back?: ReactNode; path: string; circle?: { id: string; name: string; ended: boolean; recognisable: boolean } }) {
  const [photos, counts, companions] = await Promise.all([getPhotos(user.id, { tab, circleId: circle?.id }), countPhotos(user.id, circle?.id), getCompanions(user.id)]);
  const add = circle?.ended ? null : <ButtonLink href={`/add${circle ? `?circle=${circle.id}` : ''}`} size={photos.length ? 'sm' : 'md'}><ImagePlus className="size-5" /> Add photos</ButtonLink>;
  const sorted = user.has_face && (circle?.recognisable ?? true);
  return (
    <>
      <PageTitle back={back} action={photos.length > 0 && add}>{title}</PageTitle>
      <nav aria-label="Which photos" className="mb-6 flex gap-1 overflow-x-auto rounded-full bg-sunk p-1">
        {TABS.map(([t, label]) => (
          <Link key={t} href={t === 'you' ? path : `${path}?tab=${t}`} replace aria-current={t === tab ? 'page' : undefined} className="flex h-11 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-3 text-sm font-bold text-muted aria-[current=page]:bg-card aria-[current=page]:text-ink">
            {label} <span className="font-semibold text-muted">{counts[t]}</span>{t === 'added' && counts.asking > 0 && <span className="size-2.5 rounded-full bg-tomato"><span className="sr-only">{counts.asking} waiting for you</span></span>}
          </Link>
        ))}
      </nav>
      {photos.length > 0 ? (
        <>
          <Gallery photos={photos} me={user.id} companions={companions} showCircle={!circle} pickable={tab !== 'added'} sorted={sorted} />
          {tab !== 'added' && photos.length > 1 && <div className="mt-7 grid"><SaveButton photos={photos.filter((p) => !p.asking).map(({ id, whole, taken_at }) => ({ id, whole, taken_at }))} label={`Save all ${photos.length}`} variant="soft" /></div>}
          <p className="mt-6 text-center text-sm text-muted">Photos are deleted 30 days after they’re added. Save the ones you love.</p>
        </>
      ) : tab === 'you' && !user.has_face ? (
        <Empty tone="sun" art={<Peek who={['maya', 'ben', 'leo']} />} title={counts.everyone ? 'Are you in any of these?' : 'Find every photo you’re in'} action={<ButtonLink href={`/me/face?next=${encodeURIComponent(path)}`}>Scan my face</ButtonLink>}>A 10-second scan finds photos of you as soon as anyone in your circles adds them, and in what’s already here.</Empty>
      ) : tab === 'you' ? (
        <Empty tone="sun" art={<Peek who={['maya', 'ben', 'leo']} />} title="No photos of you yet" action={add}>When someone adds a photo you’re in, it lands here by itself.</Empty>
      ) : tab === 'everyone' ? (
        <Empty tone="leaf" art={<Peek who={['ines', 'otis']} />} title="Nothing for everyone yet" action={add}>Food, views, decorations: photos with nobody in them show up here for the whole circle.</Empty>
      ) : (
        <Empty tone="violet" art={<Peek who={['yuki']} />} title="You haven’t added any" action={add}>Drop in what you took. Everyone gets the ones they’re in, without asking you for them.</Empty>
      )}
    </>
  );
}

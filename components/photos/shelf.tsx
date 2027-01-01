import Link from 'next/link';
import type { Photo, PhotoCounts } from '@/lib/photos';

/** Two stacks of photos: the ones you're in, and the ones for everybody. */
export function PhotoShelf({ path, counts, you, everyone, hasFace }: { path: string; counts: PhotoCounts; you: Photo[]; everyone: Photo[]; hasFace: boolean }) {
  if (!counts.you && !counts.everyone && !counts.added) return null;
  const stacks = [
    { href: path, title: 'Photos of you', photos: you, n: counts.you, none: hasFace ? 'None yet' : 'Scan your face to find them' },
    { href: `${path}?tab=everyone`, title: 'For everyone', photos: everyone, n: counts.everyone, none: 'None yet' },
  ];
  return (
    <section className="grid gap-3">
      {counts.asking > 0 && <Link href={`${path}?tab=added`} className="tone-rose toned flex items-center justify-between gap-4 rounded-3xl p-5 font-display text-xl font-extrabold leading-tight"><span>{counts.asking === 1 ? 'One of your photos is' : `${counts.asking} of your photos are`} waiting for you</span><span className="shrink-0 rounded-full bg-coal px-4 py-2 text-sm text-white">Decide</span></Link>}
      <div className="grid grid-cols-2 gap-3">
        {stacks.map((s) => (
          <Link key={s.title} href={s.href} className="grid content-start gap-3 rounded-3xl bg-card p-3 transition active:scale-[0.98]">
            <span className="grid aspect-square grid-cols-2 gap-1 overflow-hidden rounded-2xl bg-sunk">
              {s.photos.map((p, i) => <img key={p.id} src={p.thumb} alt="" className={`size-full min-h-0 object-cover ${s.photos.length === 1 ? 'col-span-2 row-span-2' : s.photos.length === 2 ? 'row-span-2' : s.photos.length === 3 && i === 0 ? 'row-span-2' : ''}`} />)}
            </span>
            <span className="px-1 pb-1"><span className="block font-display text-lg font-bold leading-tight">{s.title}</span><span className="text-sm text-muted">{s.n || s.none}</span></span>
          </Link>
        ))}
      </div>
    </section>
  );
}

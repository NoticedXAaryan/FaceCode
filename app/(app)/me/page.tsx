import { Pencil, Settings } from 'lucide-react';
import Link from 'next/link';
import { LinkIcon } from '@/components/link-icon';
import { NameTag } from '@/components/name-tag';
import { Qr } from '@/components/qr';
import { ShareCode } from '@/components/share-code';
import { ButtonLink, PageTitle, Panel } from '@/components/ui';
import { requestOrigin, requireUser } from '@/lib/auth';
import { VISIBILITY_LABEL } from '@/lib/constants';
import { getCard } from '@/lib/people';
import { linkLabel, platformName } from '@/lib/platforms';

export const metadata = { title: 'My card' };

export default async function Page() {
  const user = await requireUser('/me');
  const card = (await getCard(user.id, user.username))!;
  const url = `${await requestOrigin()}/u/${user.username}`;
  return (
    <div className="grid gap-5">
      <PageTitle action={<ButtonLink href="/settings" variant="ghost" size="icon" aria-label="Settings"><Settings className="size-6" /></ButtonLink>}>My card</PageTitle>
      <NameTag person={card}>{card.bio && <p className="mt-4 whitespace-pre-line text-pretty">{card.bio}</p>}</NameTag>
      <div className="flex gap-2"><ButtonLink href="/me/edit" variant="soft" className="flex-1"><Pencil className="size-5" /> Edit card</ButtonLink><ShareCode url={url} name={user.name} /></div>
      {!user.has_face && <Link href="/me/face" className="tone-sun toned rounded-3xl p-5"><strong className="block font-display text-lg">Add your face</strong>Then people in your circles can recognise you, and you can recognise them.</Link>}
      <Panel className="text-center">
        <div className="mx-auto max-w-64"><Qr value={url} label="QR code for your card" /></div>
        <p className="mt-3 text-pretty text-muted">{user.is_public ? 'Anyone who scans this sees your card and the links you’ve set to “Anyone”.' : 'Your card is private, so this only works for people in your circles and your connections. '}{!user.is_public && <Link href="/settings#privacy" className="font-semibold text-ink underline underline-offset-4">Change</Link>}</p>
      </Panel>
      <section>
        <h2 className="mb-3 text-xl font-extrabold">Links</h2>
        {card.links.length === 0 ? <Panel><p className="text-muted">No links yet. <Link href="/me/edit#links" className="font-semibold text-ink underline underline-offset-4">Add your first</Link></p></Panel> : (
          <ul className="overflow-hidden rounded-3xl bg-card">{card.links.map((l) => (
            <li key={`${l.platform}-${l.value}`} className="flex min-h-16 items-center gap-3 border-b px-4 py-2.5 last:border-0">
              <span className="grid size-10 shrink-0 place-items-center rounded-full bg-sunk"><LinkIcon platform={l.platform} /></span>
              <span className="min-w-0 flex-1"><span className="block font-semibold">{platformName(l.platform)}</span><span className="block truncate text-sm text-muted">{linkLabel(l.platform, l.value)}</span></span>
              <span className="text-sm text-muted">{VISIBILITY_LABEL[l.visibility]}</span>
            </li>
          ))}</ul>
        )}
      </section>
    </div>
  );
}

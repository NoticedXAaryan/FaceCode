'use client';

import { ChevronRight, Contact, Ellipsis, UserRoundCheck, UserRoundPlus } from 'lucide-react';
import { useState } from 'react';
import type { Card } from '@/lib/people';
import { linkLabel, linkUrl, platformName } from '@/lib/platforms';
import { api, useAction } from './client';
import { Confirm } from './confirm';
import { LinkIcon } from './link-icon';
import { firstName } from './moments/dates';
import { DaysTogether } from './moments/together';
import { NameTag } from './name-tag';
import { Button, buttonClass, TextArea } from './ui';

/** Someone else's card, wherever it appears: after a scan, from a list, or at /u/name. */
export function PersonCard({ card, signedIn, greeting, onGone }: { card: Card; signedIn: boolean; greeting?: string; onGone?: () => void }) {
  const [state, setState] = useState(card.connection);
  const [note, setNote] = useState(card.note);
  const [saved, setSaved] = useState(card.note);
  const [more, setMore] = useState(false);
  const { run, busy, router, toast } = useAction();
  const first = card.name.split(' ')[0];

  const connect = () => run(async () => {
    const next = await api<{ state: Card['connection'] }>('POST', `/api/connections/${card.username}`);
    setState(next.state);
    toast(next.state === 'connected' ? `You and ${first} are connected` : `Request sent to ${first}`);
    router.refresh();
  });
  const disconnect = () => run(async () => {
    await api('DELETE', `/api/connections/${card.username}`);
    setState('none');
    router.refresh();
  });

  return (
    <div className="grid gap-4">
      <NameTag person={card} greeting={greeting}>
        {card.bio && <p className="mt-4 whitespace-pre-line text-pretty">{card.bio}</p>}
        {card.circles.length > 0 && (
          <p className="mt-4 flex flex-wrap gap-1.5 text-sm">
            <span className="sr-only">You’re both in</span>
            {card.circles.map((c) => <span key={c.id} className="rounded-full bg-sunk px-3 py-1 font-semibold">{c.emoji} {c.name}</span>)}
          </p>
        )}
      </NameTag>

      {card.days.length > 0 && <DaysTogether name={firstName(card.name)} days={card.days} />}

      {signedIn && state !== 'self' && (
        <div className="flex gap-2">
          {state === 'none' && <Button className="flex-1" busy={busy} onClick={connect}><UserRoundPlus className="size-5" /> Connect</Button>}
          {state === 'incoming' && (
            <>
              <Button className="flex-1" busy={busy} onClick={connect}>Accept {first}’s request</Button>
              <Button variant="soft" disabled={busy} onClick={disconnect}>Decline</Button>
            </>
          )}
          {state === 'outgoing' && <Button className="flex-1" variant="soft" busy={busy} onClick={disconnect}>Requested. Tap to cancel</Button>}
          {state === 'connected' && <span className={buttonClass({ variant: 'soft' }, 'flex-1 pointer-events-none')}><UserRoundCheck className="size-5" /> Connected</span>}
          <Button variant="soft" size="icon" className="!size-12" aria-label="More options" aria-expanded={more} onClick={() => setMore(!more)}><Ellipsis className="size-5" /></Button>
        </div>
      )}
      {more && (
        <div className="animate-fade flex flex-wrap gap-2">
          {state === 'connected' && <Confirm size="sm" trigger="Remove connection" title={`Remove ${first}?`} action="Remove connection" onConfirm={disconnect}>You’ll both stop seeing links marked “Connections only”. {first} won’t be told.</Confirm>}
          <Confirm
            size="sm" trigger={`Block ${first}`} title={`Block ${first}?`} action={`Block ${first}`}
            onConfirm={() => run(async () => {
              await api('POST', `/api/blocks/${card.username}`);
              toast(`${first} is blocked`);
              router.refresh();
              if (onGone) onGone(); else router.push('/people');
            })}
          >
            You won’t be able to see, find or recognise each other, even in circles you share. {first} won’t be told. You can undo this in Settings.
          </Confirm>
        </div>
      )}

      {card.links.length > 0 && (
        <ul className="overflow-hidden rounded-3xl bg-sunk/60">
          {card.links.map((l) => {
            const url = linkUrl(l.platform, l.value);
            const inner = (
              <>
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-card"><LinkIcon platform={l.platform} /></span>
                <span className="min-w-0 flex-1"><span className="block font-semibold">{platformName(l.platform)}</span><span className="block truncate text-sm text-muted">{linkLabel(l.platform, l.value)}</span></span>
                {url && <ChevronRight className="size-5 text-muted" aria-hidden="true" />}
              </>
            );
            const row = 'flex min-h-16 items-center gap-3 px-4 py-2.5';
            return <li key={`${l.platform}-${l.value}`} className="border-b last:border-0">{url ? <a href={url} target="_blank" rel="noopener noreferrer nofollow" className={`${row} transition-colors hover:bg-sunk`}>{inner}</a> : <div className={row}>{inner}</div>}</li>;
          })}
        </ul>
      )}

      <a href={`/api/u/${card.username}/vcard`} download className={buttonClass({ variant: 'outline' })}><Contact className="size-5" /> Save to contacts</a>

      {signedIn && state !== 'self' && (
        <form className="grid gap-2" onSubmit={async (e) => { e.preventDefault(); if (await run(() => api('PUT', `/api/notes/${card.username}`, { body: note }))) { setSaved(note); toast('Note saved'); router.refresh(); } }}>
          <TextArea name="note" label="Your private note" placeholder={`Where you met, what you talked about…`} hint={`Only you can see this. ${first} can’t.`} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} />
          {note !== saved && <Button type="submit" size="sm" variant="primary" busy={busy} className="justify-self-start">Save note</Button>}
        </form>
      )}
    </div>
  );
}

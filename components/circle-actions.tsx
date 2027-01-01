'use client';

import { Copy, LogOut, QrCode, Share2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import type { Member, Role } from '@/lib/circles';
import { api, share, useAction } from './client';
import { Confirm } from './confirm';
import { PersonRow } from './person-row';
import { Sheet } from './sheet';
import { Button, Field, Panel, Switch } from './ui';

export function InviteButton({ circle, url, qr, canReplace, startOpen, quiet }: { quiet: boolean; circle: { id: string; name: string }; url: string; qr: ReactNode; canReplace: boolean; startOpen: boolean }) {
  const [open, setOpen] = useState(startOpen);
  const { run, router, toast } = useAction();
  const close = () => {
    setOpen(false);
    // ?invite=1 opens this once after creating a circle, not on every refresh.
    if (location.search) history.replaceState(null, '', location.pathname);
  };
  return (
    <>
      <Button variant={quiet ? 'soft' : 'primary'} onClick={() => setOpen(true)} className="flex-1"><QrCode className="size-5" /> Invite</Button>
      <Sheet open={open} onClose={close} title={`Invite people to ${circle.name}`}>
        <div className="mx-auto max-w-72">{qr}</div>
        <p className="mt-3 text-center text-muted">Let people scan this, or send them the link. Anyone who has it can join.</p>
        <div className="mt-4 grid gap-2">
          <Button onClick={() => run(async () => { if ((await share({ title: circle.name, text: `Drop your photos from ${circle.name}, and get the ones you’re in`, url })) === 'copied') toast('Link copied'); })}><Share2 className="size-5" /> Share link</Button>
          <Button variant="soft" onClick={() => run(async () => { await navigator.clipboard.writeText(url); toast('Link copied'); })}><Copy className="size-5" /> <span className="truncate">{url.replace(/^https?:\/\//, '')}</span></Button>
          {canReplace && <Confirm variant="ghost" size="sm" trigger="Replace this invite" title="Replace the invite?" action="Replace invite" onConfirm={() => run(async () => { await api('POST', `/api/circles/${circle.id}/invite`); router.refresh(); toast('New invite ready'); })}>The current link and code stop working straight away. People already here stay.</Confirm>}
        </div>
      </Sheet>
    </>
  );
}

export function RecognisableSwitch({ circleId, me, value, hasFace, ended }: { circleId: string; me: string; value: boolean; hasFace: boolean; ended: boolean }) {
  const [on, setOn] = useState(value);
  const { run, busy, router, toast } = useAction();
  if (ended) return <Panel><p className="font-semibold">This circle has ended</p><p className="text-sm text-muted">It takes no new photos and nobody can be recognised here. Photos already added stay until their 30 days are up.</p></Panel>;
  return (
    <Panel>
      <Switch
        label="Find me in photos here"
        detail={!hasFace ? 'You haven’t added your face yet, so this has no effect for now.' : on ? 'Photos and selfies from people here find you, and yours find them.' : 'Nobody’s photos or selfies here find you, and yours don’t find them.'}
        checked={on} disabled={busy}
        onChange={async (next) => {
          setOn(next);
          if (await run(async () => { const { found } = await api<{ found: number }>('PATCH', `/api/circles/${circleId}/members/${me}`, { recognisable: next }); if (found) toast(`We found ${found === 1 ? 'a photo' : `${found} photos`} of you`); })) router.refresh();
          else setOn(!next);
        }}
      />
    </Panel>
  );
}

const ROLE: Record<Role, string | null> = { owner: 'Owner', admin: 'Admin', member: null };

export function MemberList({ circleId, me, myRole, members }: { circleId: string; me: string; myRole: Role; members: Member[] }) {
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState<Member | null>(null);
  const { run, busy, router, toast } = useAction();
  const needle = query.trim().toLowerCase();
  const shown = members.filter((m) => `${m.name} ${m.username} ${m.headline}`.toLowerCase().includes(needle));
  const canManage = (m: Member) => m.id !== me && (myRole === 'owner' || (myRole === 'admin' && m.role === 'member'));
  const path = (m: Member) => `/api/circles/${circleId}/members/${m.id}`;

  return (
    <section aria-labelledby="members">
      <h2 id="members" className="mb-3 text-xl font-extrabold">{members.length === 1 ? 'Just you so far' : `${members.length} people`}</h2>
      {members.length > 8 && <div className="mb-3"><Field name="search" label="Search people" hideLabel type="search" placeholder="Search by name" value={query} onChange={(e) => setQuery(e.target.value)} /></div>}
      <ul className="overflow-hidden rounded-3xl bg-card">
        {shown.map((m) => (
          <PersonRow
            key={m.id} person={m} href={m.id === me ? '/me' : `/u/${m.username}`} suffix={m.id === me ? '(you)' : undefined}
            badge={ROLE[m.role]}
            action={canManage(m) && <Button variant="ghost" size="sm" className="!px-3" onClick={() => setChosen(m)}>Manage<span className="sr-only"> {m.name}</span></Button>}
          />
        ))}
        {shown.length === 0 && <li className="p-6 text-center text-muted">Nobody here matches “{query}”.</li>}
      </ul>
      <Sheet open={!!chosen} onClose={() => setChosen(null)} title={chosen?.name ?? ''}>
        {chosen && (
          <div className="grid gap-2">
            {myRole === 'owner' && (
              <Button variant="soft" busy={busy} onClick={async () => { const role = chosen.role === 'admin' ? 'member' : 'admin'; if (await run(() => api('PATCH', path(chosen), { role }))) { toast(role === 'admin' ? `${chosen.name} is now an admin` : `${chosen.name} is no longer an admin`); setChosen(null); router.refresh(); } }}>
                {chosen.role === 'admin' ? 'Remove as admin' : 'Make admin'}
              </Button>
            )}
            <Button variant="danger" busy={busy} onClick={async () => { if (await run(() => api('DELETE', path(chosen)))) { toast(`${chosen.name} was removed`); setChosen(null); router.refresh(); } }}>Remove from circle</Button>
            <p className="text-center text-sm text-muted">Removing someone also replaces the invite link, so they can’t rejoin with the old one.</p>
          </div>
        )}
      </Sheet>
    </section>
  );
}

export function LeaveCircle({ circleId, me, name, owner, alone }: { circleId: string; me: string; name: string; owner: boolean; alone: boolean }) {
  const { run, router } = useAction();
  return (
    <Confirm variant="ghost" trigger={<><LogOut className="size-5" /> Leave circle</>} title={`Leave ${name}?`} action="Leave" onConfirm={() => run(async () => { await api('DELETE', `/api/circles/${circleId}/members/${me}`); router.replace('/circles'); router.refresh(); })}>
      {alone ? 'You’re the only one here, so the circle and its photos will be deleted.' : `Photos people add from now on won’t find you. The ones you added stay until their 30 days are up.${owner ? ' Ownership passes to the longest-standing admin, or member if there isn’t one.' : ''}`}
    </Confirm>
  );
}

export function DeleteCircle({ id, name }: { id: string; name: string }) {
  const { run, router } = useAction();
  return (
    <div className="mt-10 border-t pt-6">
      <Confirm trigger="Delete circle" title={`Delete ${name}?`} action="Delete for everyone" onConfirm={() => run(async () => { await api('DELETE', `/api/circles/${id}`); router.replace('/circles'); router.refresh(); })}>
        It disappears for everyone in it, along with every photo in it. This can’t be undone.
      </Confirm>
    </div>
  );
}

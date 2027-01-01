'use client';

import { Monitor, Moon, Sun } from 'lucide-react';
import Link from 'next/link';
import { useState, useSyncExternalStore, type ReactNode } from 'react';
import type { User } from '@/lib/auth';
import { api, useAction } from './client';
import { Confirm } from './confirm';
import { dropAllPhotos } from './moments/photos';
import { forgetAll } from './photos/queue';
import { Sheet } from './sheet';
import { Button, ButtonLink, buttonClass, Field, Panel, Switch } from './ui';

const Section = ({ id, title, children }: { id?: string; title: string; children: ReactNode }) => (
  <Panel id={id} className="grid scroll-mt-6 gap-4"><h2 className="text-xl font-extrabold">{title}</h2>{children}</Panel>
);

type Theme = 'system' | 'light' | 'dark';
function ThemePicker() {
  const theme = useSyncExternalStore<Theme>(
    (fn) => { addEventListener('themechange', fn); return () => removeEventListener('themechange', fn); },
    () => (localStorage.getItem('theme') as Theme | null) ?? 'system',
    () => 'system',
  );
  const pick = (t: Theme) => {
    if (t === 'system') localStorage.removeItem('theme'); else localStorage.setItem('theme', t);
    dispatchEvent(new Event('themechange'));
  };
  return (
    <div role="radiogroup" aria-label="Appearance" className="grid grid-cols-3 gap-1 rounded-full bg-sunk p-1">
      {([['system', 'Auto', Monitor], ['light', 'Light', Sun], ['dark', 'Dark', Moon]] as const).map(([id, label, Icon]) => (
        <button key={id} type="button" role="radio" aria-checked={theme === id} onClick={() => pick(id)} className="flex h-10 items-center justify-center gap-2 rounded-full text-sm font-bold text-muted aria-checked:bg-card aria-checked:text-ink"><Icon className="size-4" aria-hidden="true" />{label}</button>
      ))}
    </div>
  );
}

export function Settings({ user, blocked, mail }: { user: User; blocked: { username: string; name: string }[]; mail: boolean }) {
  const { run, busy, errorFor, router, toast } = useAction();
  const [isPublic, setPublic] = useState(user.is_public);
  const [changing, setChanging] = useState(false);
  const [deleting, setDeleting] = useState(false);

  return (
    <div className="grid gap-4">
      <Section title="Your face">
        <p className="text-pretty text-muted">{user.has_face ? 'Photos and selfies from your circles can find you. You can switch this off circle by circle, or delete your face here.' : 'You haven’t added your face, so photos can’t find you.'}</p>
        <div className="flex flex-wrap gap-2">
          <ButtonLink href="/me/face?next=/settings" variant="soft" size="sm">{user.has_face ? 'Scan again' : 'Add my face'}</ButtonLink>
          {user.has_face && (
            <Confirm size="sm" trigger="Delete my face" title="Delete your face?" action="Delete my face" onConfirm={async () => { if (await run(() => api('DELETE', '/api/me/face'))) { toast('Your face was deleted'); router.refresh(); } }}>
              It’s erased from our database straight away. New photos won’t find you, and yours won’t sort themselves, until you add it again. Photos already sent to you stay.
            </Confirm>
          )}
        </div>
      </Section>

      <Section id="privacy" title="Who can open your card">
        <Switch label="Anyone with your link or code" checked={isPublic} disabled={busy} detail={isPublic ? 'They see your name, photo and links set to “Anyone”. Search engines are told to stay away.' : 'Only people in your circles and your connections can open it.'} onChange={async (next) => { setPublic(next); if (await run(() => api('PATCH', '/api/me', { is_public: next }))) router.refresh(); else setPublic(!next); }} />
        {blocked.length > 0 && (
          <div><h3 className="mb-2 font-semibold">Blocked</h3><ul className="grid gap-2">{blocked.map((b) => <li key={b.username} className="flex items-center justify-between gap-3"><span className="min-w-0 truncate">{b.name} <span className="text-muted">@{b.username}</span></span><Button size="sm" variant="soft" disabled={busy} onClick={async () => { if (await run(() => api('DELETE', `/api/blocks/${b.username}`))) router.refresh(); }}>Unblock</Button></li>)}</ul></div>
        )}
      </Section>

      <Section title="Appearance"><ThemePicker /></Section>

      <Section title="Account">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="min-w-0 truncate">{user.email}</p>
          {user.email_verified ? <span className="text-sm font-semibold text-muted">Confirmed</span> : mail && <Button size="sm" variant="soft" busy={busy} onClick={() => run(async () => { await api('POST', '/api/auth/verify'); toast('Check your inbox'); })}>Confirm email</Button>}
        </div>
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant="soft" onClick={() => setChanging(true)}>{user.has_password ? 'Change password' : 'Set a password'}</Button>
          <Button size="sm" variant="soft" onClick={() => run(async () => { await api('DELETE', '/api/me/sessions'); toast('Signed out everywhere else'); })}>Sign out other devices</Button>
          <a href="/api/me/export" download className={buttonClass({ size: 'sm', variant: 'soft' })}>Download my data</a>
        </div>
        <div className="flex flex-wrap gap-2 border-t pt-4">
          <Button size="sm" onClick={async () => { if (await run(() => api('POST', '/api/auth/logout'))) { forgetAll(); await dropAllPhotos(); router.replace('/'); router.refresh(); } }}>Sign out</Button>
          <Button size="sm" variant="ghost" className="!text-danger" onClick={() => setDeleting(true)}>Delete account</Button>
        </div>
      </Section>
      <p className="text-center text-sm text-muted"><Link href="/privacy" className="underline underline-offset-4">Privacy</Link> · <Link href="/terms" className="underline underline-offset-4">Terms</Link></p>

      <Sheet open={changing} onClose={() => setChanging(false)} title={user.has_password ? 'Change password' : 'Set a password'}>
        <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); const f = new FormData(e.currentTarget); if (await run(() => api('PUT', '/api/me/password', { current: f.get('current') ?? '', next: f.get('next') }))) { setChanging(false); toast('Password saved'); router.refresh(); } }}>
          {user.has_password && <Field name="current" label="Current password" type="password" autoComplete="current-password" required error={errorFor('current')} />}
          <Field name="next" label="New password" type="password" autoComplete="new-password" required hint="At least 10 characters. Other devices will be signed out." error={errorFor('next')} />
          <Button type="submit" busy={busy}>Save password</Button>
        </form>
      </Sheet>
      <Sheet open={deleting} onClose={() => setDeleting(false)} title="Delete your account?">
        <form className="grid gap-4" onSubmit={async (e) => { e.preventDefault(); const confirm = new FormData(e.currentTarget).get('confirm'); if (await run(() => api('DELETE', '/api/me', { confirm }))) { forgetAll(); await dropAllPhotos(); router.replace('/'); router.refresh(); } }}>
          <p className="text-muted">Your card, face, photo, links, notes, moments and connections are erased straight away. Circles you own pass to someone else in them. This can’t be undone.</p>
          <Field name="confirm" label={user.has_password ? 'Your password' : 'Type your email address'} type={user.has_password ? 'password' : 'email'} autoComplete={user.has_password ? 'current-password' : 'off'} required error={errorFor('confirm')} />
          <Button type="submit" variant="danger" busy={busy}>Delete everything</Button>
        </form>
      </Sheet>
    </div>
  );
}

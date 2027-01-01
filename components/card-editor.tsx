'use client';

import { useEffect, useState } from 'react';
import type { Color } from '@/lib/constants';
import { api, useAction } from './client';
import { ColorPicker } from './color-picker';
import { NameTag } from './name-tag';
import { Button, Field, TextArea } from './ui';

type Profile = { name: string; username: string | null; headline: string; bio: string; color: Color; avatar_id: string | null };

/** The first save (no username yet) also asks for age. */
export function CardEditor({ profile, onSaved }: { profile: Profile; onSaved?: () => void }) {
  const first = !profile.username;
  const suggestion = profile.name.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 20);
  const [form, setForm] = useState({ name: profile.name, username: profile.username ?? (suggestion.length >= 3 ? suggestion : ''), headline: profile.headline, bio: profile.bio, color: profile.color });
  const [adult, setAdult] = useState(false);
  const [check, setCheck] = useState<{ for: string; available: boolean; reason?: string } | null>(null);
  const { run, busy, error, errorFor, router, toast } = useAction();
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => setForm((f) => ({ ...f, [key]: value }));

  const { username } = form;
  useEffect(() => {
    if (username.length < 3 || username === profile.username) return;
    const timer = setTimeout(() => {
      api<{ available: boolean; reason?: string }>('GET', `/api/me/username?u=${encodeURIComponent(username)}`).then((r) => setCheck({ for: username, ...r })).catch(() => {});
    }, 350);
    return () => clearTimeout(timer);
  }, [username, profile.username]);
  const checked = check?.for === username ? check : null;

  return (
    <form
      className="grid gap-6"
      onSubmit={async (e) => {
        e.preventDefault();
        const ok = await run(() => api('PATCH', '/api/me', first ? { ...form, adult } : form));
        if (!ok) return;
        if (onSaved) onSaved();
        else {
          toast('Card saved');
          router.push('/me');
        }
        router.refresh();
      }}
    >
      <NameTag person={{ ...form, avatar_id: profile.avatar_id }} />
      <div className="grid gap-4">
        <Field name="name" label="Name" autoComplete="name" required maxLength={50} value={form.name} onChange={(e) => set('name', e.target.value)} error={errorFor('name')} hint="What people should call you." />
        <Field
          name="username" label="Username" prefix="@" required minLength={3} maxLength={20} autoCapitalize="none" autoCorrect="off" spellCheck={false}
          value={username} onChange={(e) => set('username', e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
          error={errorFor('username') ?? (checked && !checked.available ? checked.reason : null)} hint={checked?.available ? 'That one’s free.' : 'Letters, numbers and underscores.'}
        />
        <Field name="headline" label="One line about you (optional)" placeholder="2nd-year architecture, always at the climbing wall" maxLength={80} value={form.headline} onChange={(e) => set('headline', e.target.value)} error={errorFor('headline')} />
        {!first && <TextArea name="bio" label="More about you (optional)" maxLength={280} value={form.bio} onChange={(e) => set('bio', e.target.value)} error={errorFor('bio')} hint={`${form.bio.length}/280`} />}
        <ColorPicker value={form.color} onChange={(c) => set('color', c)} />
        {first && (
          <label className="flex items-start gap-3 rounded-2xl bg-card p-4">
            <input type="checkbox" required checked={adult} onChange={(e) => setAdult(e.target.checked)} className="mt-0.5 size-5 shrink-0 accent-cobalt" />
            <span>I’m 18 or older</span>
          </label>
        )}
        {error && !error.field && <p role="alert" className="text-sm font-medium text-danger">{error.message}</p>}
      </div>
      <Button type="submit" busy={busy}>{first ? 'Continue' : 'Save card'}</Button>
    </form>
  );
}

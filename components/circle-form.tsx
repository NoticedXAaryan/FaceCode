'use client';

import { useState } from 'react';
import type { PhotoRules } from '@/lib/circles';
import { EMOJI, type Color } from '@/lib/constants';
import { api, useAction } from './client';
import { ColorPicker } from './color-picker';
import { Button, Field, TextArea } from './ui';

type Initial = { id?: string; name: string; description: string; emoji: string; color: Color; ends_at: string | null } & PhotoRules;
const RULES = [
  { key: 'photos_people', label: 'Photos of people go to', options: [['people', 'Whoever’s in them'], ['everyone', 'The whole circle']] },
  { key: 'photos_empty', label: 'Photos with nobody in them go to', options: [['everyone', 'The whole circle'], ['me', 'Nobody, until they’re shared']] },
  { key: 'photos_unknown', label: 'When there’s a face we don’t know', options: [['ask', 'Ask whoever added it'], ['people', 'Send it to the people we know']] },
] as const;
const DURATIONS = [
  { id: 'open', label: 'No end date', days: null },
  { id: 'day', label: '24 hours', days: 1 },
  { id: 'week', label: '1 week', days: 7 },
  { id: 'month', label: '30 days', days: 30 },
] as const;

export function CircleForm({ initial }: { initial?: Initial }) {
  const [form, setForm] = useState<Initial>(initial ?? { name: '', description: '', emoji: '🎉', color: 'sun' as Color, ends_at: null, photos_people: 'people', photos_unknown: 'ask', photos_empty: 'everyone' });
  const [duration, setDuration] = useState<string>(initial?.ends_at ? 'keep' : 'open');
  const { run, busy, errorFor, router, toast } = useAction();

  const endsAt = () => {
    if (duration === 'keep') return form.ends_at;
    const days = DURATIONS.find((d) => d.id === duration)?.days;
    return days ? new Date(Date.now() + days * 86_400_000).toISOString() : null;
  };

  return (
    <form
      className="grid gap-6"
      onSubmit={(e) => {
        e.preventDefault();
        void run(async () => {
          const body = { name: form.name, description: form.description, emoji: form.emoji, color: form.color, ends_at: endsAt(), photos_people: form.photos_people, photos_unknown: form.photos_unknown, photos_empty: form.photos_empty };
          if (initial?.id) {
            await api('PATCH', `/api/circles/${initial.id}`, body);
            toast('Circle saved');
            router.push(`/circles/${initial.id}`);
          } else {
            const { id } = await api<{ id: string }>('POST', '/api/circles', body);
            router.replace(`/circles/${id}?invite=1`);
          }
          router.refresh();
        });
      }}
    >
      <div className={`tone-${form.color} toned flex min-h-36 items-start justify-between gap-3 rounded-3xl p-5`} aria-hidden="true">
        <span className="font-display text-3xl font-extrabold leading-tight">{form.name || 'Your circle'}</span><span className="text-4xl">{form.emoji}</span>
      </div>
      <Field name="name" label="Name" placeholder="Climbing club" required minLength={2} maxLength={60} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} error={errorFor('name')} />
      <TextArea name="description" label="What’s it for? (optional)" rows={2} maxLength={200} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} error={errorFor('description')} />
      <fieldset>
        <legend className="mb-1.5 text-sm font-semibold">Icon</legend>
        <div className="grid grid-cols-7 gap-1.5 sm:grid-cols-10">
          {EMOJI.map((e) => (
            <label key={e} className="relative grid aspect-square place-items-center rounded-2xl text-2xl hover:bg-sunk has-checked:bg-sunk has-checked:outline-2 has-checked:outline-ink has-focus-visible:outline-3 has-focus-visible:outline-cobalt">
              <input type="radio" name="emoji" className="sr-only" checked={form.emoji === e} onChange={() => setForm({ ...form, emoji: e })} aria-label={e} />{e}
            </label>
          ))}
        </div>
      </fieldset>
      <ColorPicker value={form.color} onChange={(color) => setForm({ ...form, color })} />
      <fieldset>
        <legend className="text-sm font-semibold">How long should it last?</legend>
        <p className="mb-2 text-sm text-muted">When a circle ends, it stops taking photos and nobody can be recognised through it. Leave time for everyone to add theirs.</p>
        <div className="flex flex-wrap gap-2">
          {[...(initial?.ends_at ? [{ id: 'keep', label: 'Keep current end' }] : []), ...DURATIONS].map((d) => (
            <label key={d.id} className="relative rounded-full border-2 px-4 py-2.5 text-sm font-semibold has-checked:border-ink has-checked:bg-ink has-checked:text-bg has-focus-visible:outline-3 has-focus-visible:outline-cobalt">
              <input type="radio" name="duration" className="sr-only" checked={duration === d.id} onChange={() => setDuration(d.id)} />{d.label}
            </label>
          ))}
        </div>
        {errorFor('ends_at') && <p role="alert" className="mt-2 text-sm font-medium text-danger">{errorFor('ends_at')}</p>}
      </fieldset>
      <details className="group rounded-3xl bg-card p-5" open={!!initial?.id}>
        <summary className="cursor-pointer font-display text-lg font-bold">Who gets which photos</summary>
        <p className="mt-1 text-sm text-muted">These are the defaults. Whoever adds a photo can change it, and anyone in it can take it down. New rules apply to new photos.</p>
        <div className="mt-4 grid gap-5">
          {RULES.map((rule) => (
            <fieldset key={rule.key}>
              <legend className="mb-2 font-semibold">{rule.label}</legend>
              <div className="flex flex-wrap gap-2">
                {rule.options.map(([value, label]) => (
                  <label key={value} className="relative rounded-full border-2 px-4 py-2.5 text-sm font-semibold has-checked:border-ink has-checked:bg-ink has-checked:text-bg has-focus-visible:outline-3 has-focus-visible:outline-cobalt">
                    <input type="radio" name={rule.key} className="sr-only" checked={form[rule.key] === value} onChange={() => setForm({ ...form, [rule.key]: value })} />{label}
                  </label>
                ))}
              </div>
            </fieldset>
          ))}
        </div>
      </details>
      <Button type="submit" busy={busy}>{initial?.id ? 'Save circle' : 'Create circle'}</Button>
    </form>
  );
}

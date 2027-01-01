'use client';

import { ArrowDown, ArrowUp, Plus, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { MAX_LINKS, VISIBILITIES, VISIBILITY_LABEL, type Visibility } from '@/lib/constants';
import type { CardLink } from '@/lib/people';
import { normaliseLink, PLATFORMS, platformName, platformPlaceholder } from '@/lib/platforms';
import { api, useAction } from './client';
import { LinkIcon } from './link-icon';
import { Sheet } from './sheet';
import { Button, inputClass } from './ui';

type Row = CardLink & { key: number };
let nextKey = 0;

export function LinksEditor({ links }: { links: CardLink[] }) {
  const [rows, setRows] = useState<Row[]>(() => links.map((l) => ({ ...l, key: nextKey++ })));
  const [adding, setAdding] = useState(false);
  const [checked, setChecked] = useState(false);
  const { run, busy, toast, router } = useAction();
  const change = (key: number, patch: Partial<Row>) => setRows((all) => all.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  const move = (i: number, by: number) => setRows((all) => { const next = [...all]; [next[i], next[i + by]] = [next[i + by]!, next[i]!]; return next; });
  const bad = (r: Row) => !normaliseLink(r.platform, r.value);

  return (
    <div className="grid gap-3">
      {rows.length === 0 && <p className="text-muted">Add the places people should find you. You choose who sees each one.</p>}
      <ul className="grid gap-3">
        {rows.map((r, i) => {
          const name = platformName(r.platform);
          const wrong = checked && bad(r);
          return (
            <li key={r.key} className="grid gap-2 rounded-2xl bg-sunk/60 p-3">
              <div className="flex items-center gap-2">
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-card"><LinkIcon platform={r.platform} /></span>
                <span className="flex-1 font-semibold">{name}</span>
                <Button variant="ghost" size="icon" aria-label={`Move ${name} up`} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="size-5" /></Button>
                <Button variant="ghost" size="icon" aria-label={`Move ${name} down`} disabled={i === rows.length - 1} onClick={() => move(i, 1)}><ArrowDown className="size-5" /></Button>
                <Button variant="ghost" size="icon" aria-label={`Remove ${name}`} onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}><Trash2 className="size-5" /></Button>
              </div>
              <input aria-label={name} aria-invalid={wrong || undefined} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder={platformPlaceholder(r.platform)} value={r.value} onChange={(e) => change(r.key, { value: e.target.value })} className={`${inputClass} h-12`} />
              {wrong && <p role="alert" className="text-sm font-medium text-danger">That doesn’t look like a {name} link or name.</p>}
              <label className="flex items-center justify-between gap-3 pl-1 text-sm text-muted">Who can see it
                <select value={r.visibility} onChange={(e) => change(r.key, { visibility: e.target.value as Visibility })} className="h-10 rounded-full bg-card px-3 font-semibold text-ink">
                  {VISIBILITIES.map((v) => <option key={v} value={v}>{VISIBILITY_LABEL[v]}</option>)}
                </select>
              </label>
            </li>
          );
        })}
      </ul>
      <div className="flex gap-2">
        <Button variant="soft" className="flex-1" disabled={rows.length >= MAX_LINKS} onClick={() => setAdding(true)}><Plus className="size-5" /> Add a link</Button>
        <Button className="flex-1" busy={busy} onClick={async () => {
          setChecked(true);
          if (rows.some(bad)) return;
          if (await run(() => api('PUT', '/api/me/links', { links: rows.map(({ key: _, ...r }) => r) }))) { toast('Links saved'); router.refresh(); }
        }}>Save links</Button>
      </div>
      <Sheet open={adding} onClose={() => setAdding(false)} title="Add a link">
        <ul className="grid grid-cols-3 gap-2">
          {PLATFORMS.map((p) => (
            <li key={p.id}>
              <button type="button" onClick={() => { setRows((all) => [...all, { key: nextKey++, platform: p.id, value: '', visibility: p.id === 'phone' || p.id === 'whatsapp' || p.id === 'email' ? 'connections' : 'circles' }]); setChecked(false); setAdding(false); }} className="grid w-full justify-items-center gap-2 rounded-2xl bg-sunk/60 px-1 py-4 text-sm font-semibold hover:bg-sunk">
                <LinkIcon platform={p.id} className="size-6" />{p.name}
              </button>
            </li>
          ))}
        </ul>
      </Sheet>
    </div>
  );
}

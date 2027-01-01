'use client';

import { useState } from 'react';
import type { Connection } from '@/lib/people';
import { PersonRow } from './person-row';
import { Field } from './ui';

/** Searches notes too: "the one from the ceramics table" is how people remember. */
export function PeopleSearch({ people }: { people: Connection[] }) {
  const [query, setQuery] = useState('');
  const needle = query.trim().toLowerCase();
  const shown = people.filter((p) => `${p.name} ${p.username} ${p.headline} ${p.note}`.toLowerCase().includes(needle));
  return (
    <>
      {people.length > 5 && <div className="mb-3"><Field name="search" label="Search connections" hideLabel type="search" placeholder="Search names and your notes" value={query} onChange={(e) => setQuery(e.target.value)} /></div>}
      <ul className="overflow-hidden rounded-3xl bg-card">
        {shown.map((p) => <PersonRow key={p.id} person={p} href={`/u/${p.username}`} detail={p.note || undefined} />)}
        {shown.length === 0 && <li className="p-6 text-center text-muted">Nobody matches “{query}”.</li>}
      </ul>
    </>
  );
}

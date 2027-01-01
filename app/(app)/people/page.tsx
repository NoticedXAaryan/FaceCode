import { Peek } from '@/components/buddy';
import { PeopleSearch } from '@/components/people-search';
import { PersonRow } from '@/components/person-row';
import { ButtonLink, Empty, PageTitle } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { getConnections, getRecents } from '@/lib/people';
import { ago } from '@/lib/time';

export const metadata = { title: 'People' };

export default async function Page() {
  const user = await requireUser('/people');
  const [connections, recents] = await Promise.all([getConnections(user.id), getRecents(user.id)]);
  const asking = connections.filter((c) => c.state === 'incoming');
  const connected = connections.filter((c) => c.state === 'connected');
  const list = 'overflow-hidden rounded-3xl bg-card';
  return (
    <div className="grid gap-7">
      <PageTitle>People</PageTitle>
      {asking.length > 0 && <section><h2 className="mb-3 text-xl font-extrabold">Want to connect</h2><ul className={list}>{asking.map((p) => <PersonRow key={p.id} person={p} href={`/u/${p.username}`} badge="New" />)}</ul></section>}
      {recents.length > 0 && <section><h2 className="mb-3 text-xl font-extrabold">Recently recognised</h2><ul className={list}>{recents.map((p) => <PersonRow key={p.id} person={p} href={`/u/${p.username}`} detail={[p.circle, ago(p.last_at)].filter(Boolean).join(' · ')} />)}</ul></section>}
      <section>
        {connected.length > 0 && <h2 className="mb-3 text-xl font-extrabold">Connections</h2>}
        {connected.length > 0 ? <PeopleSearch people={connected} /> : (
          <Empty tone="rose" art={<Peek who={['ben', 'ines']} />} title="No connections yet" action={<><ButtonLink href="/scan">Scan someone</ButtonLink><ButtonLink href="/me" variant="soft">Show my code</ButtonLink></>}>
            When you meet someone you want to keep in touch with, open their card and tap Connect.
          </Empty>
        )}
      </section>
    </div>
  );
}

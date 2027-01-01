import { Peek } from '@/components/buddy';
import { PeopleSearch } from '@/components/people-search';
import { PersonRow } from '@/components/person-row';
import { ButtonLink, Empty, PageTitle } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { Awhile, Friends } from '@/components/moments/together';
import { getFriends } from '@/lib/moments';
import { getConnections, getRecents } from '@/lib/people';
import { ago } from '@/lib/time';

export const metadata = { title: 'People' };

export default async function Page() {
  const user = await requireUser('/people');
  const [connections, recents, friends] = await Promise.all([getConnections(user.id), getRecents(user.id), getFriends(user.id)]);
  const asking = connections.filter((c) => c.state === 'incoming');
  const connected = connections.filter((c) => c.state === 'connected');
  const list = 'overflow-hidden rounded-3xl bg-card';
  return (
    <div className="grid gap-7">
      <PageTitle>People</PageTitle>
      {asking.length > 0 && <section><h2 className="mb-3 text-xl font-extrabold">Want to connect</h2><ul className={list}>{asking.map((p) => <PersonRow key={p.id} person={p} href={`/u/${p.username}`} badge="New" />)}</ul></section>}
      <Awhile friends={friends} max={5} />
      {friends.length > 0 && <section><h2 className="mb-3 text-xl font-extrabold">In your circles</h2><Friends friends={friends} /></section>}
      {recents.length > 0 && <section><h2 className="mb-3 text-xl font-extrabold">Recently recognised</h2><ul className={list}>{recents.map((p) => <PersonRow key={p.id} person={p} href={`/u/${p.username}`} detail={[p.circle, ago(p.last_at)].filter(Boolean).join(' · ')} />)}</ul></section>}
      {(connected.length > 0 || friends.length === 0) && <section>
        {connected.length > 0 && <h2 className="mb-3 text-xl font-extrabold">Connections</h2>}
        {connected.length > 0 ? <PeopleSearch people={connected} /> : (
          <Empty tone="rose" art={<Peek who={['ben', 'ines']} />} title="Nobody here yet" action={<><ButtonLink href="/circles">Go to circles</ButtonLink><ButtonLink href="/me" variant="soft">Show my code</ButtonLink></>}>
            People from your circles appear here, with the days you’ve spent together.
          </Empty>
        )}
      </section>}
    </div>
  );
}

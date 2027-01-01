import { Peek } from '@/components/buddy';
import { AddPhotos } from '@/components/photos/add';
import { ButtonLink, Empty, PageTitle } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { getMyCircles } from '@/lib/circles';
import { photosEnabled } from '@/lib/env';

export const metadata = { title: 'Add photos' };

export default async function Page({ searchParams }: PageProps<'/add'>) {
  const user = await requireUser('/add');
  const circles = (await getMyCircles(user.id)).filter((c) => !c.ended);
  const { circle } = await searchParams;
  return (
    <div className="mx-auto max-w-lg">
      <PageTitle>Add photos</PageTitle>
      {!photosEnabled() ? (
        <Empty tone="teal" art={<Peek who={['yuki']} />} title="Photos aren’t switched on yet" action={<ButtonLink href="/scan">Take a selfie</ButtonLink>}>Whoever runs this site still has to connect somewhere to keep them. Selfies and everything else work in the meantime.</Empty>
      ) : circles.length ? (
        <AddPhotos me={user.id} hasFace={user.has_face} start={typeof circle === 'string' ? circle : null} circles={circles.map((c) => ({ id: c.id, name: c.name, emoji: c.emoji, people: c.members, sorts: user.has_face && c.recognisable, photos_people: c.photos_people, photos_unknown: c.photos_unknown, photos_empty: c.photos_empty }))} />
      ) : (
        <Empty tone="violet" art={<Peek who={['maya', 'otis', 'sam']} />} title="First, a circle to share with" action={<ButtonLink href="/circles/new">Create a circle</ButtonLink>}>Make one for the trip, the party or the flat. Then everyone drops their photos in, and each person gets theirs.</Empty>
      )}
    </div>
  );
}

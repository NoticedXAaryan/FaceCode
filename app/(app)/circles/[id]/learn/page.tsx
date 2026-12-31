import { notFound, redirect } from 'next/navigation';
import { Back } from '@/components/back';
import { NameQuiz } from '@/components/name-quiz';
import { PageTitle } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { getMembers, getMyCircle } from '@/lib/circles';

export const metadata = { title: 'Learn names' };

export default async function Page({ params }: PageProps<'/circles/[id]/learn'>) {
  const { id } = await params;
  const user = await requireUser(`/circles/${id}/learn`);
  const circle = await getMyCircle(user.id, id);
  if (!circle) notFound();
  const people = (await getMembers(user.id, id)).filter((m) => m.id !== user.id && m.avatar_id);
  if (people.length < 3) redirect(`/circles/${id}`);
  return (
    <>
      <PageTitle back={<Back href={`/circles/${id}`} />}>Who’s this?</PageTitle>
      <NameQuiz people={people.map(({ id, name, headline, avatar_id }) => ({ id, name, headline, avatar_id: avatar_id! }))} back={`/circles/${id}`} />
    </>
  );
}

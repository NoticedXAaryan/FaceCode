import { notFound } from 'next/navigation';
import { Back } from '@/components/back';
import { CircleForm } from '@/components/circle-form';
import { DeleteCircle } from '@/components/circle-actions';
import { PageTitle } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { getMyCircle } from '@/lib/circles';

export const metadata = { title: 'Edit circle' };

export default async function Page({ params }: PageProps<'/circles/[id]/edit'>) {
  const { id } = await params;
  const user = await requireUser(`/circles/${id}/edit`);
  const circle = await getMyCircle(user.id, id);
  if (!circle || circle.role === 'member') notFound();
  return (
    <>
      <PageTitle back={<Back href={`/circles/${id}`} />}>Edit circle</PageTitle>
      <CircleForm initial={{ id, name: circle.name, description: circle.description, emoji: circle.emoji, color: circle.color, ends_at: circle.ends_at?.toISOString() ?? null, photos_people: circle.photos_people, photos_unknown: circle.photos_unknown, photos_empty: circle.photos_empty }} />
      {circle.role === 'owner' && <DeleteCircle id={id} name={circle.name} />}
    </>
  );
}

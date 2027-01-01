import { notFound } from 'next/navigation';
import { Back } from '@/components/back';
import { PhotosPage, readTab } from '@/components/photos/page';
import { requireUser } from '@/lib/auth';
import { getMyCircle } from '@/lib/circles';

export const metadata = { title: 'Photos' };

export default async function Page({ params, searchParams }: PageProps<'/circles/[id]/photos'>) {
  const { id } = await params;
  const user = await requireUser(`/circles/${id}/photos`);
  const circle = await getMyCircle(user.id, id);
  if (!circle) notFound();
  return <PhotosPage user={user} tab={readTab((await searchParams).tab)} title={circle.name} back={<Back href={`/circles/${id}`} />} path={`/circles/${id}/photos`} circle={circle} />;
}

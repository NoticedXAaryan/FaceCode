import { PhotosPage, readTab } from '@/components/photos/page';
import { requireUser } from '@/lib/auth';

export const metadata = { title: 'Photos' };

export default async function Page({ searchParams }: PageProps<'/photos'>) {
  return <PhotosPage user={await requireUser('/photos')} tab={readTab((await searchParams).tab)} title="Photos" path="/photos" />;
}

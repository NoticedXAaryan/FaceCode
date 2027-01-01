import { EnrolPage } from '@/components/face/enrol-page';
import { requireUser } from '@/lib/auth';
import { safeNext } from '@/lib/validation';

export const metadata = { title: 'Add your face' };

export default async function Page({ searchParams }: PageProps<'/me/face'>) {
  const user = await requireUser('/me/face');
  return <EnrolPage hasPhoto={!!user.avatar_id} next={safeNext((await searchParams).next, '/me')} />;
}

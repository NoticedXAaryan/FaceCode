import { Back } from '@/components/back';
import { CircleForm } from '@/components/circle-form';
import { PageTitle } from '@/components/ui';
import { requireUser } from '@/lib/auth';

export const metadata = { title: 'New circle' };

export default async function Page() {
  await requireUser('/circles/new');
  return (
    <>
      <PageTitle back={<Back href="/circles" />}>New circle</PageTitle>
      <CircleForm />
    </>
  );
}

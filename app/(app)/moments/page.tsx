import { Back } from '@/components/back';
import { Peek } from '@/components/buddy';
import { MomentList } from '@/components/moments/list';
import { ButtonLink, Empty, PageTitle } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { getMoments } from '@/lib/moments';

export const metadata = { title: 'Moments' };

export default async function Page() {
  const user = await requireUser('/moments');
  const moments = await getMoments(user.id, { limit: 300 });
  return (
    <>
      <PageTitle back={<Back href="/circles" />}>Moments</PageTitle>
      <MomentList moments={moments} months />
      {!moments.length && (
        <Empty tone="sun" art={<Peek who={['leo', 'yuki', 'ben']} />} title="No moments yet" action={<ButtonLink href="/scan">Take a selfie</ButtonLink>}>Next time you’re with friends from a circle, take one selfie together. It counts for everyone in it. Photos you’re both in count too.</Empty>
      )}
      <p className="mt-6 text-center text-sm text-pretty text-muted">Only the people in a moment can see it. Pictures stay on the phone that took them.</p>
    </>
  );
}

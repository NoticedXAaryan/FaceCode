import { Back } from '@/components/back';
import { Settings } from '@/components/settings';
import { PageTitle } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { q } from '@/lib/db';
import { mailEnabled } from '@/lib/env';

export const metadata = { title: 'Settings' };

export default async function Page() {
  const user = await requireUser('/settings');
  const blocked = await q<{ username: string; name: string }>(
    'select u.username, u.name from fc.blocks b join fc.users u on u.id = b.blocked_id where b.blocker_id = $1 order by b.created_at desc',
    [user.id],
  );
  return (
    <>
      <PageTitle back={<Back href="/me" />}>Settings</PageTitle>
      <Settings user={user} blocked={blocked} mail={mailEnabled()} />
    </>
  );
}

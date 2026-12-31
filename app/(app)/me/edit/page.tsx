import { Back } from '@/components/back';
import { CardEditor } from '@/components/card-editor';
import { LinksEditor } from '@/components/links-editor';
import { PhotoPicker } from '@/components/photo-picker';
import { PageTitle, Panel } from '@/components/ui';
import { requireUser } from '@/lib/auth';
import { getCard } from '@/lib/people';

export const metadata = { title: 'Edit card' };

export default async function Page() {
  const user = await requireUser('/me/edit');
  const card = (await getCard(user.id, user.username))!;
  return (
    <div className="grid gap-6">
      <PageTitle back={<Back href="/me" />}>Edit card</PageTitle>
      <Panel><PhotoPicker person={user} /></Panel>
      <CardEditor profile={user} />
      <Panel id="links" className="scroll-mt-6"><h2 className="mb-3 text-xl font-extrabold">Links</h2><LinksEditor links={card.links} /></Panel>
    </div>
  );
}

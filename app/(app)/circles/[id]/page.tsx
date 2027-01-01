import { Camera, GraduationCap, ImagePlus, Settings2 } from 'lucide-react';
import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { Back } from '@/components/back';
import { InviteButton, LeaveCircle, MemberList, RecognisableSwitch } from '@/components/circle-actions';
import { PhotoShelf } from '@/components/photos/shelf';
import { Qr } from '@/components/qr';
import { ButtonLink } from '@/components/ui';
import { requestOrigin, requireUser } from '@/lib/auth';
import { getMembers, getMyCircle } from '@/lib/circles';
import { CircleWeeks } from '@/components/moments/together';
import { MomentList } from '@/components/moments/list';
import { getCircleDays, getMoments } from '@/lib/moments';
import { countPhotos, getPhotos } from '@/lib/photos';
import { ending } from '@/lib/time';

export const metadata: Metadata = { title: 'Circle' };

export default async function Page({ params, searchParams }: PageProps<'/circles/[id]'>) {
  const { id } = await params;
  const user = await requireUser(`/circles/${id}`);
  const circle = await getMyCircle(user.id, id);
  if (!circle) notFound();
  const [members, days, moments, counts, ofMe, forAll] = await Promise.all([getMembers(user.id, id), getCircleDays(id), getMoments(user.id, { circleId: id, limit: 5 }),
    countPhotos(user.id, id), getPhotos(user.id, { tab: 'you', circleId: id, limit: 4 }), getPhotos(user.id, { tab: 'everyone', circleId: id, limit: 4 })]);
  const url = `${await requestOrigin()}/join/${circle.invite_code}`;
  const when = ending(circle.ends_at, circle.ended);
  const learnable = members.filter((m) => m.id !== user.id && m.avatar_id).length;

  return (
    <div className="grid gap-5">
      <div className={`tone-${circle.color} toned rounded-[2rem] p-5`}>
        <div className="flex items-center justify-between">
          <Back href="/circles" label="Home" />
          {circle.role !== 'member' && <ButtonLink href={`/circles/${id}/edit`} variant="ghost" size="icon" aria-label="Edit circle" className="!text-inherit hover:!bg-black/10"><Settings2 className="size-6" /></ButtonLink>}
        </div>
        <p className="mt-4 text-5xl" aria-hidden="true">{circle.emoji}</p>
        <h1 className="mt-2 text-4xl font-extrabold leading-none tracking-tight">{circle.name}</h1>
        {circle.description && <p className="mt-2 max-w-prose text-pretty font-medium">{circle.description}</p>}
        {when && <p className="mt-3 inline-block rounded-full bg-black/10 px-3 py-1 text-sm font-bold">{when}</p>}
      </div>
      {!circle.ended && <ButtonLink href={`/add?circle=${id}`} className="h-14 text-lg"><ImagePlus className="size-5" /> Add photos</ButtonLink>}
      <PhotoShelf path={`/circles/${id}/photos`} counts={counts} you={ofMe} everyone={forAll} hasFace={user.has_face} />
      <div className="flex flex-wrap gap-2 empty:hidden">
        {!circle.ended && <InviteButton quiet={circle.members > 1} circle={{ id, name: circle.name }} url={url} qr={<Qr value={url} label={`QR code to join ${circle.name}`} />} canReplace={circle.role !== 'member'} startOpen={(await searchParams).invite === '1'} />}
        {!circle.ended && circle.members > 1 && <ButtonLink href={`/scan?circle=${id}`} variant="soft" className="flex-1"><Camera className="size-5" /> Selfie</ButtonLink>}
        {learnable >= 3 && <ButtonLink href={`/circles/${id}/learn`} variant="soft" className="flex-1"><GraduationCap className="size-5" /> Learn names</ButtonLink>}
      </div>
      {(circle.members > 1 || days.length > 0) && <CircleWeeks days={days} />}
      {moments.length > 0 && <section><h2 className="mb-3 text-xl font-extrabold">Your moments here</h2><MomentList moments={moments} /></section>}
      <RecognisableSwitch circleId={id} me={user.id} value={circle.recognisable} hasFace={user.has_face} ended={circle.ended} />
      <MemberList circleId={id} me={user.id} myRole={circle.role} members={members} />
      <div className="flex justify-center"><LeaveCircle circleId={id} me={user.id} name={circle.name} owner={circle.role === 'owner'} alone={circle.members === 1} /></div>
    </div>
  );
}

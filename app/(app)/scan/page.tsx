import { Scanner } from '@/components/face/scanner';
import { requireUser } from '@/lib/auth';
import { getMyCircles } from '@/lib/circles';
import { getCompanions } from '@/lib/moments';

export const metadata = { title: 'Selfie' };

export default async function Page({ searchParams }: PageProps<'/scan'>) {
  const user = await requireUser('/scan');
  const [all, companions, query] = await Promise.all([getMyCircles(user.id), getCompanions(user.id), searchParams]);
  const live = all.filter((c) => !c.ended);
  // Circles you're alone in can't hold a moment yet.
  const shared = live.filter((c) => companions.some((p) => p.circles.includes(c.id)));
  return (
    <Scanner
      me={{ name: user.name, color: user.color }}
      hasFace={user.has_face}
      canMatch={live.some((c) => c.recognisable && c.members > 1)}
      circles={(shared.length ? shared : live).map(({ id, name, emoji }) => ({ id, name, emoji }))}
      companions={companions}
      startMode={query.mode === 'names' ? 'names' : 'selfie'}
      startCircle={typeof query.circle === 'string' ? query.circle : null}
    />
  );
}

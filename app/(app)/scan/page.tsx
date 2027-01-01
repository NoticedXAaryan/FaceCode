import { Scanner } from '@/components/face/scanner';
import { requireUser } from '@/lib/auth';
import { getMyCircles } from '@/lib/circles';

export const metadata = { title: 'Scan' };

export default async function Page() {
  const user = await requireUser('/scan');
  const circles = await getMyCircles(user.id);
  return <Scanner hasFace={user.has_face} canMatch={circles.some((c) => !c.ended && c.recognisable && c.members > 1)} />;
}

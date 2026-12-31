import { HttpError, publicRoute } from '@/lib/http';
import { getCard } from '@/lib/people';

export const GET = publicRoute<{ username: string }>(async ({ params, user }) => {
  const card = await getCard(user?.id ?? null, params.username);
  if (!card) throw new HttpError(404, 'We can’t find that person.');
  return card;
});

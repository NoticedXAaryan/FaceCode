import { uuid, userRoute } from '@/lib/http';
import { confirmMoment, leaveMoment } from '@/lib/moments';

type Params = { id: string };

/** "I was there." */
export const PUT = userRoute<Params>(({ params, user }) => confirmMoment(user.id, uuid(params.id)));

/** Takes you out of it, or with ?everyone=1 deletes it for all. */
export const DELETE = userRoute<Params>(({ req, params, user }) =>
  leaveMoment(user.id, uuid(params.id), req.nextUrl.searchParams.get('everyone') === '1'));

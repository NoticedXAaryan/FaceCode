import { endSession } from '@/lib/auth';
import { publicRoute } from '@/lib/http';

export const POST = publicRoute(async () => endSession());

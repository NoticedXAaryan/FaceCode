import type { User } from '@/lib/auth';
import { unreadCount } from '@/lib/people';
import { Shell } from './shell';

export async function AppFrame({ user, children }: { user: User; children: React.ReactNode }) {
  return <Shell me={{ name: user.name, color: user.color, avatar_id: user.avatar_id }} unread={await unreadCount(user.id)}>{children}</Shell>;
}

import { AppFrame } from '@/components/app-frame';
import { currentUser } from '@/lib/auth';

export const metadata = { robots: { index: false } };

/** Each page checks sign-in itself, so it can send people back to the right place. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  return user?.username ? <AppFrame user={user}>{children}</AppFrame> : children;
}

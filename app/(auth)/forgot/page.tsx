import { ForgotForm } from '@/components/auth-form';
import { mailEnabled } from '@/lib/env';

export const metadata = { title: 'Reset your password' };
export const dynamic = 'force-dynamic';

export default function Page() {
  return <ForgotForm enabled={mailEnabled()} />;
}

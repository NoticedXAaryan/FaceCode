'use client';

import { Check, CircleAlert } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Spinner } from '../ui';
import { isBusy, useQueue } from './queue';

/** Follows you around the app while photos are still going out. */
export function UploadStatus() {
  const items = useQueue();
  const path = usePathname();
  if (path === '/add' || path === '/scan' || !items.some((i) => isBusy(i) || i.state === 'failed')) return null;
  const busy = items.filter((i) => i.state !== 'sent' && i.state !== 'failed').length;
  const big = items.filter((i) => i.original === 'waiting').length;
  const failed = items.filter((i) => i.state === 'failed').length;
  return (
    <Link href="/add" className="fixed inset-x-4 bottom-[calc(env(safe-area-inset-bottom)+6.25rem)] z-30 mx-auto flex w-fit max-w-full animate-rise items-center gap-3 rounded-full bg-ink py-3 pl-4 pr-5 font-semibold text-bg shadow-xl lg:bottom-6 lg:left-64">
      {busy || big ? <Spinner className="size-5" /> : failed ? <CircleAlert className="size-5" /> : <Check className="size-5" />}
      {busy ? `Sharing ${busy} ${busy === 1 ? 'photo' : 'photos'}…` : big ? `Sending ${big} in full size…` : `${failed} didn’t go`}
    </Link>
  );
}

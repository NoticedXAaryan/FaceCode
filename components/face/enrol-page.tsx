'use client';

import { useRouter } from 'next/navigation';
import { Enrol } from './enrol';

export function EnrolPage({ hasPhoto, next }: { hasPhoto: boolean; next: string }) {
  const router = useRouter();
  return <div className="mx-auto max-w-md"><Enrol hasPhoto={hasPhoto} onDone={() => { router.push(next); router.refresh(); }} onSkip={() => router.back()} /></div>;
}

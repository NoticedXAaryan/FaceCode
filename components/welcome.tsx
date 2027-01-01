'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import type { User } from '@/lib/auth';
import { CardEditor } from './card-editor';
import { Enrol } from './face/enrol';

export function Welcome({ user, next }: { user: User; next: string }) {
  const [step, setStep] = useState(user.username ? 2 : 1);
  const router = useRouter();
  const finish = () => {
    router.replace(next);
    router.refresh();
  };
  return (
    <>
      <div role="progressbar" aria-label="Setup" aria-valuemin={1} aria-valuemax={2} aria-valuenow={step} className="mb-6 mt-6 grid grid-cols-2 gap-1.5">
        {[1, 2].map((n) => <span key={n} className={`h-2 rounded-full transition-colors ${n <= step ? 'bg-sun' : 'bg-line'}`} />)}
      </div>
      {step === 1 ? (
        <>
          <h1 className="mb-1 text-3xl font-extrabold tracking-tight">Fill in your name tag</h1>
          <p className="mb-5 text-muted">This is what people in your circles see.</p>
          <CardEditor profile={user} onSaved={() => setStep(2)} />
        </>
      ) : (
        <Enrol hasPhoto={!!user.avatar_id} onDone={finish} onSkip={finish} />
      )}
    </>
  );
}

'use client';

import { Button } from '@/components/ui';

export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <main className="mx-auto grid min-h-[80dvh] max-w-md content-center justify-items-center gap-4 px-5 text-center">
      <h1 className="text-4xl font-extrabold tracking-tight">Something broke on our side</h1>
      <p className="text-muted">Try again. If it keeps happening, come back in a few minutes.</p>
      <Button onClick={reset}>Try again</Button>
    </main>
  );
}

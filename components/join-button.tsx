'use client';

import { useState } from 'react';
import { api, useAction } from './client';
import { Button, Switch } from './ui';

export function JoinButton({ code, hasFace }: { code: string; hasFace: boolean }) {
  const [recognisable, setRecognisable] = useState(true);
  const { run, busy, router } = useAction();
  return (
    <>
      {hasFace && <div className="mb-3 rounded-2xl bg-sunk/70 p-4 text-left"><Switch label="Recognise and be recognised" checked={recognisable} onChange={setRecognisable} /></div>}
      <Button busy={busy} onClick={() => run(async () => { const { id } = await api<{ id: string }>('POST', '/api/circles/join', { code, recognisable }); router.replace(`/circles/${id}`); router.refresh(); })}>Join circle</Button>
    </>
  );
}

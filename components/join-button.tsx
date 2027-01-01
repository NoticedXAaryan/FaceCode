'use client';

import { useState } from 'react';
import { api, useAction } from './client';
import { Button, Switch } from './ui';

export function JoinButton({ code, hasFace }: { code: string; hasFace: boolean }) {
  const [recognisable, setRecognisable] = useState(true);
  const { run, busy, router, toast } = useAction();
  return (
    <>
      {hasFace && <div className="mb-3 rounded-2xl bg-sunk/70 p-4 text-left"><Switch label="Find me in photos here" checked={recognisable} onChange={setRecognisable} /></div>}
      <Button busy={busy} onClick={() => run(async () => { const { id, found } = await api<{ id: string; found?: number }>('POST', '/api/circles/join', { code, recognisable }); if (found) toast(`We found ${found === 1 ? 'a photo' : `${found} photos`} of you`); router.replace(`/circles/${id}${found ? '/photos' : ''}`); router.refresh(); })}>Join circle</Button>
    </>
  );
}

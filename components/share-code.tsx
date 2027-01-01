'use client';

import { Share2 } from 'lucide-react';
import { share, useAction } from './client';
import { Button } from './ui';

export function ShareCode({ url, name }: { url: string; name: string }) {
  const { run, toast } = useAction();
  return <Button className="flex-1" onClick={() => run(async () => { if ((await share({ title: name, url })) === 'copied') toast('Link copied'); })}><Share2 className="size-5" /> Share</Button>;
}

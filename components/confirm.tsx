'use client';

import { useState, type ReactNode } from 'react';
import { Button, type ButtonStyle } from './ui';
import { Sheet } from './sheet';

/** A button that asks once before doing something hard to undo. */
export function Confirm({ trigger, title, children, action, onConfirm, variant = 'outline', size, className }: {
  trigger: ReactNode; title: string; children: ReactNode; action: string; onConfirm: () => Promise<unknown>; className?: string;
} & ButtonStyle) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  return (
    <>
      <Button variant={variant} size={size} className={className} onClick={() => setOpen(true)}>{trigger}</Button>
      <Sheet open={open} onClose={() => setOpen(false)} title={title}>
        <div className="text-muted">{children}</div>
        <div className="mt-5 grid gap-2">
          <Button
            variant="danger"
            busy={busy}
            onClick={async () => {
              setBusy(true);
              await onConfirm();
              setBusy(false);
              setOpen(false);
            }}
          >
            {action}
          </Button>
          <Button variant="soft" onClick={() => setOpen(false)}>Cancel</Button>
        </div>
      </Sheet>
    </>
  );
}

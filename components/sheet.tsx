'use client';

import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';

/** Slides up on phones, centred on larger screens. Native dialog, so focus and Escape just work. */
export function Sheet({ open, onClose, title, children }: { open: boolean; onClose: () => void; title: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    if (open && dialog && !dialog.open) dialog.showModal();
    if (!open) dialog?.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="m-0 mt-auto max-h-[92dvh] w-full max-w-none overflow-y-auto overscroll-contain rounded-t-[2rem] bg-card p-0 text-ink backdrop:bg-black/55 open:animate-rise sm:m-auto sm:max-w-md sm:rounded-[2rem]"
    >
      {open && (
        <div className="p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)]">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-xl font-extrabold">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="-mr-1 grid size-11 place-items-center rounded-full bg-sunk"><X className="size-5" /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

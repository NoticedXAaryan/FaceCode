'use client';

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';

type Toast = { id: number; text: string; kind: 'good' | 'bad' };
const Context = createContext<(text: string, kind?: Toast['kind']) => void>(() => {});
export const useToast = () => useContext(Context);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<Toast | null>(null);
  const show = useCallback((text: string, kind: Toast['kind'] = 'good') => setToast({ id: Date.now(), text, kind }), []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.kind === 'bad' ? 6000 : 3000);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <Context value={show}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-4 top-[calc(env(safe-area-inset-top)+1rem)] z-50 flex justify-center">
        {toast && (
          <p key={toast.id} className={`tone-${toast.kind === 'bad' ? 'tomato' : 'leaf'} toned animate-slap max-w-md rounded-2xl px-5 py-3 font-semibold shadow-lg`}>{toast.text}</p>
        )}
      </div>
    </Context>
  );
}

'use client';

import { useRouter } from 'next/navigation';
import { useCallback, useState } from 'react';
import { useToast } from './toast';

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
    public field?: string,
  ) {
    super(message);
  }
}

export async function api<T = { ok: true }>(method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE', path: string, body?: unknown): Promise<T> {
  const raw = body instanceof Blob;
  let res: Response;
  try {
    res = await fetch(path, {
      method,
      body: raw ? body : body === undefined ? undefined : JSON.stringify(body),
      headers: body === undefined || raw ? undefined : { 'Content-Type': 'application/json' },
    });
  } catch {
    throw new ApiError(0, 'You seem to be offline. Check your connection and try again.');
  }
  const data = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, data?.error ?? 'Something broke on our side. Try again in a moment.', data?.field);
  return data as T;
}

/**
 * Runs a write and tracks it. Errors tied to a form field land in `error`;
 * anything else is also shown as a toast unless `inline` is set.
 */
export function useAction({ inline = false } = {}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);
  const toast = useToast();
  const router = useRouter();

  const run = useCallback(
    async (work: () => Promise<unknown>): Promise<boolean> => {
      setBusy(true);
      setError(null);
      try {
        await work();
        return true;
      } catch (e) {
        const problem = e instanceof ApiError ? e : new ApiError(0, 'Something went wrong. Try again.');
        if (!(e instanceof ApiError)) console.error(e);
        if (problem.status === 401 && !inline) router.push('/login');
        setError({ message: problem.message, field: problem.field });
        if (!inline && !problem.field) toast(problem.message, 'bad');
        return false;
      } finally {
        setBusy(false);
      }
    },
    [inline, router, toast],
  );
  const errorFor = (field: string) => (error?.field === field ? error.message : null);
  return { run, busy, error, errorFor, router, toast };
}

export async function share(data: { title: string; text?: string; url: string }): Promise<'shared' | 'copied' | 'cancelled'> {
  if (navigator.share && matchMedia('(pointer: coarse)').matches) {
    try {
      await navigator.share(data);
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'cancelled';
    }
  }
  await navigator.clipboard.writeText(data.url);
  return 'copied';
}

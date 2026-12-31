'use client';

import { useEffect } from 'react';
import { api } from './client';

export function MarkRead({ when }: { when: boolean }) {
  useEffect(() => {
    if (when) api('POST', '/api/notifications').catch(() => {});
  }, [when]);
  return null;
}

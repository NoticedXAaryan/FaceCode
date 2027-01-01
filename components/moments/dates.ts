'use client';

import { useSyncExternalStore } from 'react';
export * from '@/lib/days';
import { daysBetween, toDay } from '@/lib/streak';

/** Today where the person is, as YYYY-MM-DD. */
export const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const never = () => () => {};
/** The server doesn't know the time zone, so it starts from UTC and the browser corrects it. */
export const useToday = () => useSyncExternalStore(never, localToday, () => toDay(Date.now()));

/** "today", "yesterday", "4 days ago", "3 weeks ago", "5 months ago" */
export function since(day: string, today: string): string {
  const n = Math.max(0, daysBetween(day, today));
  if (n === 0) return 'today';
  if (n === 1) return 'yesterday';
  if (n < 14) return `${n} days ago`;
  if (n < 70) return `${Math.floor(n / 7)} weeks ago`;
  return n < 730 ? `${Math.floor(n / 30.4)} months ago` : `${Math.floor(n / 365)} years ago`;
}
export const names = (list: string[]) => new Intl.ListFormat('en-GB').format(list);
export const firstName = (name: string) => name.split(' ')[0]!;
export const nth = (n: number) => `${n}${({ one: 'st', two: 'nd', few: 'rd' } as Record<string, string>)[new Intl.PluralRules('en', { type: 'ordinal' }).select(n)] ?? 'th'}`;

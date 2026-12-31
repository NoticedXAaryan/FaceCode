export function ago(date: Date | string): string {
  const s = Math.max(0, (Date.now() - new Date(date).getTime()) / 1000);
  if (s < 60) return 'just now';
  for (const [size, unit] of [[86400 * 7, 'w'], [86400, 'd'], [3600, 'h'], [60, 'm']] as const) {
    if (s >= size) return `${Math.floor(s / size)}${unit} ago`;
  }
  return '';
}

/** "Ends in 3 days" / "Ended". Rounds up, so it never claims to end sooner than it does. */
export function ending(date: Date | string | null, ended: boolean): string | null {
  if (!date) return null;
  if (ended) return 'Ended';
  const hours = Math.ceil((new Date(date).getTime() - Date.now()) / 3_600_000);
  return hours <= 1 ? 'Ends within the hour' : hours < 48 ? `Ends in ${hours} hours` : `Ends in ${Math.ceil(hours / 24)} days`;
}

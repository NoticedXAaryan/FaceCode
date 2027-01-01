/** Days are plain 'YYYY-MM-DD' strings in the taker's own calendar. */
const DAY = 86_400_000;
const toTime = (day: string) => Date.parse(`${day}T00:00:00Z`);
export const toDay = (time: number) => new Date(time).toISOString().slice(0, 10);

/** Weeks start on Monday. Returns a running number, so neighbours differ by one. */
export const weekOf = (day: string) => Math.floor((toTime(day) / DAY + 3) / 7);
export const daysBetween = (from: string, to: string) => Math.round((toTime(to) - toTime(from)) / DAY);

/** Weeks in a row with at least one day, up to now. This week only counts once it has one, and never breaks the run. */
export function weeksInARow(days: string[], today: string): number {
  const weeks = new Set(days.map(weekOf));
  let week = weekOf(today);
  if (!weeks.has(week)) week--;
  let run = 0;
  while (weeks.has(week--)) run++;
  return run;
}

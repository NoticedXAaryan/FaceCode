/** Formats YYYY-MM-DD days. They carry no time zone, so neither does this. */
const format = (day: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...options }).format(new Date(`${day}T00:00:00Z`));
export const longDay = (day: string) => format(day, { weekday: 'long', day: 'numeric', month: 'long' });
export const fullDate = (day: string) => format(day, { day: 'numeric', month: 'long', year: 'numeric' });
export const monthOf = (day: string) => format(day, { month: 'long', year: 'numeric' });
export const weekday = (day: string) => format(day, { weekday: 'short' });
export const dateNumber = (day: string) => String(Number(day.slice(8)));

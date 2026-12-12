/** Dates here are calendar days such as "2026-12-12". They have no time or time zone. */

const DAY_MS = 86_400_000;

function partsIn(timeZone: string, time: Date, options: Intl.DateTimeFormatOptions) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone, ...options }).formatToParts(time);
  return (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((part) => part.type === type)?.value ?? '';
}

/** Today's date in a time zone. */
export function todayIn(timeZone: string, now: Date): string {
  const part = partsIn(timeZone, now, { year: 'numeric', month: '2-digit', day: '2-digit' });
  return `${part('year')}-${part('month')}-${part('day')}`;
}

/** The hour in a time zone, from 0 to 23. */
export function hourIn(timeZone: string, now: Date): number {
  return Number(partsIn(timeZone, now, { hour: '2-digit', hourCycle: 'h23' })('hour')) % 24;
}

/** A short clock time such as "2:30". */
export function clockIn(timeZone: string, time: Date): string {
  const part = partsIn(timeZone, time, { hour: 'numeric', minute: '2-digit', hour12: true });
  return `${part('hour')}:${part('minute')}`;
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
}

/** The seven days, Monday first, of the week that holds `date`. */
export function weekOf(date: string): string[] {
  const sinceMonday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
  return Array.from({ length: 7 }, (_, i) => addDays(date, i - sinceMonday));
}

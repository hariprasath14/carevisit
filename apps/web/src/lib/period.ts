import { addDays, daysBetween, MAX_DAYS, weekOf, type Period } from '@carevisit/shared';

/** The periods to choose from, on the Visits and Reports pages. */
export const periodNames = {
  today: 'Today',
  yesterday: 'Yesterday',
  week: 'This week',
  last: 'Last week',
  pick: 'Choose dates',
};
export type PeriodChoice = keyof typeof periodNames;

export const isChoice = (value: string | null): value is PeriodChoice =>
  value !== null && Object.hasOwn(periodNames, value);

/** A real calendar day from the page address. */
export const isDay = (value: string | null): value is string =>
  value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

function weekAround(date: string): Period {
  const days = weekOf(date);
  return { from: days[0] ?? date, to: days.at(-1) ?? date };
}

function periodOf(choice: Exclude<PeriodChoice, 'pick'>, today: string): Period {
  switch (choice) {
    case 'today':
      return { from: today, to: today };
    case 'yesterday':
      return { from: addDays(today, -1), to: addDays(today, -1) };
    case 'week':
      return weekAround(today);
    case 'last':
      return weekAround(addDays(today, -7));
  }
}

interface ShownPeriod {
  choice: PeriodChoice;
  period: Period;
  /** Why these dates cannot be used, or null. */
  problem: string | null;
}

/** The period in the page address. This week if there is none. */
export function readPeriod(params: URLSearchParams, today: string): ShownPeriod {
  const wanted = params.get('dates');
  const choice = isChoice(wanted) ? wanted : 'week';
  if (choice !== 'pick') return { choice, period: periodOf(choice, today), problem: null };

  const [from, to] = [params.get('from'), params.get('to')];
  const period = { from: isDay(from) ? from : today, to: isDay(to) ? to : today };
  const days = daysBetween(period.from, period.to);
  const problem =
    days < 1
      ? 'The first day must be before the last day.'
      : days > MAX_DAYS
        ? `Choose ${MAX_DAYS} days or fewer.`
        : null;
  return { choice, period, problem };
}

/** Puts a choice in the page address. Choosing dates starts from the days shown now. */
export function writeChoice(params: URLSearchParams, choice: PeriodChoice, shown: Period): void {
  for (const key of ['dates', 'from', 'to']) params.delete(key);
  if (choice === 'pick') writePeriod(params, shown);
  else if (choice !== 'week') params.set('dates', choice);
}

/** Puts exact dates in the page address. */
export function writePeriod(params: URLSearchParams, { from, to }: Period): void {
  params.set('dates', 'pick');
  params.set('from', from);
  params.set('to', to);
}

const dayParts = (date: string) => {
  const day = new Date(`${date}T00:00:00Z`);
  const month = new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', month: 'long' }).format(day);
  return { day: day.getUTCDate(), month };
};

/** "7 – 13 December", or "28 December – 3 January". */
export function periodText({ from, to }: Period): string {
  const [first, last] = [dayParts(from), dayParts(to)];
  return first.month === last.month
    ? `${first.day} – ${last.day} ${last.month}`
    : `${first.day} ${first.month} – ${last.day} ${last.month}`;
}

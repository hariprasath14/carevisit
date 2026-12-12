import { addDays, weekOf, type Period } from '@carevisit/shared';
import { useAddress } from './address';
import { dayName } from './board';

/** A real calendar day from the page address. */
export const isDay = (value: string | null): value is string =>
  value !== null && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));

export type Length = 'day' | 'week';

interface ShownDays {
  length: Length;
  period: Period;
}

function periodAround(length: Length, date: string): Period {
  if (length === 'day') return { from: date, to: date };
  const days = weekOf(date);
  return { from: days[0] ?? date, to: days.at(-1) ?? date };
}

const holds = ({ from, to }: Period, date: string) => from <= date && date <= to;

/** One day or one week from the page address. This week if there is none. */
export function readDays(params: URLSearchParams, today: string, latest?: string): ShownDays {
  const length = params.get('show') === 'day' ? 'day' : 'week';
  const wanted = params.get('on');
  const date = isDay(wanted) ? wanted : today;
  return { length, period: periodAround(length, latest && date > latest ? latest : date) };
}

/** The same, for the page address. Today and this week need no date. */
export function daysAddress(length: Length, date: string, today: string) {
  const period = periodAround(length, date);
  return {
    show: length === 'day' ? 'day' : '',
    on: holds(period, today) ? '' : period.from,
  };
}

/** From a week to a day: today if it is in that week, or else the Monday. */
export const dayIn = (period: Period, today: string): string =>
  holds(period, today) ? today : period.from;

/** The days on a page, and how to show other ones. Reports have no days after today. */
export function useDays(today: string, latest?: string) {
  const { params, change } = useAddress();
  const { length, period } = readDays(params, today, latest);
  const step = length === 'day' ? 1 : 7;
  return {
    length,
    period,
    isNow: holds(period, today),
    hasNext: !latest || addDays(period.from, step) <= latest,
    move: (way: -1 | 1) => {
      change(daysAddress(length, addDays(period.from, way * step), today));
    },
    setLength: (next: Length) => {
      const date = next === 'day' ? dayIn(period, today) : period.from;
      change(daysAddress(next, date, today));
    },
    openDay: (date: string) => {
      change(daysAddress('day', date, today), { isNewStep: true });
    },
  };
}
export type Days = ReturnType<typeof useDays>;

const dayParts = (date: string) => {
  const [, day = '', month = ''] = dayName(date).split(' ');
  return { day, month };
};

/** "7 – 13 December", or "28 December – 3 January". */
export function periodText({ from, to }: Period): string {
  const [first, last] = [dayParts(from), dayParts(to)];
  return first.month === last.month
    ? `${first.day} – ${last.day} ${last.month}`
    : `${first.day} ${first.month} – ${last.day} ${last.month}`;
}

/** "Today, 13 December", "Saturday 12 December" or the week. */
export function daysTitle({ length, period }: ShownDays, today: string): string {
  if (length === 'week') return periodText(period);
  if (period.from !== today) return dayName(period.from);
  const { day, month } = dayParts(today);
  return `Today, ${day} ${month}`;
}

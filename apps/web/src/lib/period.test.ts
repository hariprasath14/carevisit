import { describe, expect, it } from 'vitest';
import { keepChoices } from './address';
import { dayIn, daysAddress, daysTitle, isDay, periodText, readDays } from './period';

const sunday = '2026-12-13';
const week = { from: '2026-12-07', to: '2026-12-13' };
const read = (address: string, latest?: string) =>
  readDays(new URLSearchParams(address), sunday, latest);

describe('the days in the page address', () => {
  it('are this week when there are none, or they make no sense', () => {
    expect(read('')).toEqual({ length: 'week', period: week });
    expect(read('show=toString&on=2026-13-40')).toEqual({ length: 'week', period: week });
    expect(isDay('2026-12-13')).toBe(true);
  });

  it('can be one day, or the whole week around a day', () => {
    expect(read('show=day')).toEqual({ length: 'day', period: { from: sunday, to: sunday } });
    expect(read('on=2026-12-02').period).toEqual({ from: '2026-11-30', to: '2026-12-06' });
  });

  it('never go past the last day a report has', () => {
    expect(read('show=day&on=2026-12-20', sunday).period.from).toBe(sunday);
    expect(read('on=2026-12-20', sunday).period).toEqual(week);
    expect(read('on=2026-12-20').period.from).toBe('2026-12-14');
  });

  it('are left out for today and this week', () => {
    expect(daysAddress('day', sunday, sunday)).toEqual({ show: 'day', on: '' });
    expect(daysAddress('week', '2026-12-09', sunday)).toEqual({ show: '', on: '' });
    expect(daysAddress('week', '2026-12-02', sunday)).toEqual({ show: '', on: '2026-11-30' });
  });
});

it('goes from a week to today, or to its Monday', () => {
  expect(dayIn(week, '2026-12-10')).toBe('2026-12-10');
  expect(dayIn({ from: '2026-11-30', to: '2026-12-06' }, sunday)).toBe('2026-11-30');
});

it('names the days', () => {
  const day = (date: string) => ({ length: 'day' as const, period: { from: date, to: date } });
  expect(daysTitle(day(sunday), sunday)).toBe('Today, 13 December');
  expect(daysTitle(day('2026-12-12'), sunday)).toBe('Saturday 12 December');
  expect(daysTitle({ length: 'week', period: week }, sunday)).toBe('7 – 13 December');
  expect(periodText({ from: '2026-12-28', to: '2027-01-03' })).toBe('28 December – 3 January');
});

it('keeps the days and people between Visits and Reports, and nothing else', () => {
  const params = new URLSearchParams('show=day&client=c1&status=missed&visit=v1');
  expect(keepChoices('/reports', params)).toBe('/reports?show=day&client=c1');
  expect(keepChoices('/visits', params, { issue: 'weak_gps' })).toBe(
    '/visits?show=day&client=c1&issue=weak_gps',
  );
  expect(keepChoices('/visits', new URLSearchParams())).toBe('/visits');
});

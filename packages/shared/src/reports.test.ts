import { describe, expect, it } from 'vitest';
import { hoursText, minutesWorked, periodSchema, timesheetsFileName } from './reports';

describe('hours', () => {
  it('reads well under and over an hour', () => {
    expect([0, 45, 60, 305].map(hoursText)).toEqual(['0m', '45m', '1h 00m', '5h 05m']);
  });

  it('matches the clock times, whatever the seconds are', () => {
    const start = new Date('2026-12-12T09:04:50Z');
    expect(minutesWorked(start, new Date('2026-12-12T10:05:10Z'))).toBe(61);
  });
});

describe('a period', () => {
  const isFine = (from: string, to: string) => periodSchema.safeParse({ from, to }).success;

  it('is one day to a month', () => {
    expect(isFine('2026-12-12', '2026-12-12')).toBe(true);
    expect(isFine('2026-12-01', '2026-12-31')).toBe(true);
    expect(isFine('2026-12-01', '2027-01-01')).toBe(false);
    expect(isFine('2026-12-12', '2026-12-11')).toBe(false);
  });
});

it('names the timesheets after the whole week', () => {
  expect(timesheetsFileName('2026-12-09')).toBe('timesheets-2026-12-07-to-2026-12-13.csv');
});

import { expect, it } from 'vitest';
import { addDays, clock24In, clockIn, hourIn, nearestTime, todayIn, weekOf } from './dates';

it('reads the day and time where the agency is', () => {
  const time = new Date('2026-12-12T19:05:00Z');
  expect(todayIn('Asia/Kolkata', time)).toBe('2026-12-13');
  expect(todayIn('America/New_York', time)).toBe('2026-12-12');
  expect(hourIn('Asia/Kolkata', time)).toBe(0);
  expect(clockIn('Asia/Kolkata', time)).toBe('12:35');
  expect(clockIn('America/New_York', time)).toBe('2:05');
});

it('starts every week on Monday', () => {
  const week = weekOf('2026-12-12');
  expect([week[0], week[6]]).toEqual(['2026-12-07', '2026-12-13']);
  expect(weekOf('2026-12-13')).toEqual(week);
  expect(weekOf('2026-12-07')).toEqual(week);
  expect(addDays('2026-12-28', 7)).toBe('2027-01-04');
});

it('finds the moment a typed clock time means', () => {
  const near = (zone: string, clock: string, time: string) =>
    nearestTime(zone, clock, new Date(time)).toISOString();
  // 5:30 pm there. A quarter past midnight is the next day.
  expect(near('Asia/Kolkata', '17:05', '2026-12-12T12:00:20Z')).toBe('2026-12-12T11:35:00.000Z');
  expect(near('Asia/Kolkata', '00:15', '2026-12-12T18:00:00Z')).toBe('2026-12-12T18:45:00.000Z');
  expect(near('Asia/Kolkata', '23:50', '2026-12-12T18:45:00Z')).toBe('2026-12-12T18:20:00.000Z');
  // The clocks go forward at 2 am on 8 March 2026 in New York.
  expect(near('America/New_York', '01:30', '2026-03-08T08:00:00Z')).toBe(
    '2026-03-08T06:30:00.000Z',
  );
  expect(clock24In('Asia/Kolkata', new Date('2026-12-12T19:05:00Z'))).toBe('00:35');
});

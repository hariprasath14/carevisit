import { expect, it } from 'vitest';
import { addDays, clockIn, hourIn, todayIn, weekOf } from './dates';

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

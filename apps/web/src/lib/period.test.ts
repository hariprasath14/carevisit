import { describe, expect, it } from 'vitest';
import { periodText, readPeriod, writeChoice } from './period';

const sunday = '2026-12-13';
const read = (address: string) => readPeriod(new URLSearchParams(address), sunday);

describe('the dates in the page address', () => {
  it('are this week when there are none, or they make no sense', () => {
    const week = { from: '2026-12-07', to: '2026-12-13' };
    expect(read('')).toEqual({ choice: 'week', period: week, problem: null });
    expect(read('dates=toString')).toMatchObject({ choice: 'week' });
  });

  it('can be a day or the week before', () => {
    expect(read('dates=today').period).toEqual({ from: sunday, to: sunday });
    expect(read('dates=yesterday').period).toEqual({ from: '2026-12-12', to: '2026-12-12' });
    expect(read('dates=last').period).toEqual({ from: '2026-11-30', to: '2026-12-06' });
  });

  it('say what is wrong with chosen days', () => {
    expect(read('dates=pick&from=2026-12-01&to=2026-12-05').problem).toBeNull();
    expect(read('dates=pick&from=2026-12-05&to=2026-12-01').problem).toContain('before');
    expect(read('dates=pick&from=2026-10-01&to=2026-12-01').problem).toContain('31 days');
  });

  it('keep the days on screen when choosing dates, and the other filters', () => {
    const params = new URLSearchParams('dates=last&status=done');
    writeChoice(params, 'pick', read('dates=last').period);
    expect(params.toString()).toBe('status=done&dates=pick&from=2026-11-30&to=2026-12-06');
    writeChoice(params, 'week', read('').period);
    expect(params.toString()).toBe('status=done');
  });
});

it('names a week inside a month and across two', () => {
  expect(periodText({ from: '2026-12-07', to: '2026-12-13' })).toBe('7 – 13 December');
  expect(periodText({ from: '2026-12-28', to: '2027-01-03' })).toBe('28 December – 3 January');
});

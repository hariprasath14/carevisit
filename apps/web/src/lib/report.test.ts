import { describe, expect, it } from 'vitest';
import type { Overview } from '@carevisit/shared';
import {
  barNames,
  beforeText,
  differenceText,
  issuesOf,
  overviewTitle,
  shortReason,
} from './report';

const overview = (changes: Partial<Overview> = {}): Overview => ({
  from: '2026-12-07',
  to: '2026-12-13',
  totals: { planned: 103, happened: 101, toReview: 4 },
  before: { planned: 111, happened: 108 },
  bars: [],
  issues: [],
  shortOfCare: [],
  lateCaregivers: [],
  lateStarts: [],
  ...changes,
});
const saturday = { from: '2026-12-12', to: '2026-12-12' };

describe('the first sentence', () => {
  it('says how many visits happened, and when', () => {
    const week = { length: 'week', isNow: true } as const;
    expect(overviewTitle(overview(), week)).toBe(
      '101 of 103 visits happened so far this week. 2 were missed.',
    );
    const one = overview({ ...saturday, totals: { planned: 1, happened: 0, toReview: 0 } });
    expect(overviewTitle(one, { length: 'day', isNow: false })).toBe(
      '0 of 1 visit happened on Saturday. 1 was missed.',
    );
    const all = overview({ totals: { planned: 8, happened: 8, toReview: 0 } });
    expect(overviewTitle(all, { length: 'week', isNow: false })).toBe('8 of 8 visits happened.');
  });

  it('compares only when there is something to compare with', () => {
    expect(beforeText(overview(), 'week')).toBe('The week before, 108 of 111 happened.');
    expect(beforeText(overview(saturday), 'day')).toBe('The Saturday before, 108 of 111 happened.');
    expect(beforeText(overview({ before: { planned: 0, happened: 0 } }), 'week')).toBeNull();
  });
});

it('lists weak GPS only when there was some', () => {
  const issue = (type: Overview['issues'][number]['type'], count: number) => ({
    type,
    count,
    before: 0,
    toReview: 0,
  });
  const types = (count: number) =>
    issuesOf(overview({ issues: [issue('weak_gps', count), issue('missed', 0)] })).map(
      ({ type }) => type,
    );
  expect(types(0)).toEqual(['missed']);
  expect(types(1)).toEqual(['missed', 'weak_gps']);
});

it('names a bar for a day or an hour', () => {
  const bar = { date: '2026-12-12', onTime: 0, late: 0, missed: 0 };
  expect(barNames({ ...bar, hour: null })).toEqual({
    short: 'Sat 12',
    long: 'Saturday 12 December',
  });
  expect([0, 9, 12, 15].map((hour) => barNames({ ...bar, hour }).short)).toEqual([
    '12 am',
    '9 am',
    '12 pm',
    '3 pm',
  ]);
});

it('says why a client got less care', () => {
  const one = {
    client: { id: 'c', name: 'Clara Boyd', address: '9 Birch Lane', photo: null },
    plannedMinutes: 120,
    minutes: 60,
    missed: 0,
    shortOn: '2026-12-10',
  };
  expect(shortReason({ ...one, missed: 2 }, 'week')).toBe('2 missed visits');
  expect(shortReason(one, 'week')).toBe('Short visit on Thursday');
  expect(shortReason(one, 'day')).toBe('Short visit');
});

it('writes a difference with its sign', () => {
  expect(differenceText(-72)).toEqual({ text: '−1h 12m', isMuchLess: true });
  expect(differenceText(-4)).toEqual({ text: '−4m', isMuchLess: false });
  expect(differenceText(4).text).toBe('+4m');
  expect(differenceText(0).text).toBe('0m');
});

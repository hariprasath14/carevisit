import { describe, expect, it } from 'vitest';
import type { BoardVisit } from '@carevisit/shared';
import {
  byCaregiver,
  countLooks,
  doingNow,
  headlineFor,
  lookOf,
  newsBetween,
  shortStatus,
  timeAxis,
} from './board';

const timeZone = 'Asia/Kolkata';
/** Indian time on 12 December. */
const at = (time: string) => new Date(`2026-12-12T${time}:00+05:30`).toISOString();

function visit(client: string, caregiver: string, changes: Partial<BoardVisit> = {}): BoardVisit {
  return {
    id: client,
    client: {
      id: client,
      name: `${client} Lee`,
      address: '9 Birch Lane',
      photo: null,
      lat: 13,
      lng: 80,
    },
    caregiver: { id: caregiver, name: `${caregiver} Kim`, phone: '(555) 010-0140', photo: null },
    serviceType: 'personal_care',
    scheduledStart: at('09:15'),
    scheduledEnd: at('10:15'),
    status: 'scheduled',
    checkedInAt: null,
    checkedOutAt: null,
    problems: [],
    ...changes,
  };
}
const done = { status: 'done', checkedInAt: at('09:13'), checkedOutAt: at('10:14') } as const;

describe('the headline', () => {
  const title = (...visits: BoardVisit[]) => headlineFor(visits, 'today', timeZone).title;

  it('starts with someone who is waiting now', () => {
    const late = visit('Ida', 'David', { status: 'late' });
    const missed = visit('Harold', 'Sunita', { status: 'missed' });
    const headline = headlineFor([missed, late], 'today', timeZone);
    expect(headline.title).toBe('Ida is still waiting for David');
    expect(headline.text).toBe('David was due at 9:15. Harold’s 9:15 visit was missed too.');
    expect(headline.call?.name).toBe('David Kim');
  });

  it('then tells about missed visits and problems', () => {
    expect(title(visit('Harold', 'Sunita', { status: 'missed' }))).toBe(
      'Harold’s visit was missed',
    );
    expect(
      title(visit('Clara', 'Leela', { ...done, status: 'exception', problems: ['weak_gps'] })),
    ).toBe('1 visit needs a look');
  });

  it('says so when all is well', () => {
    expect(title(visit('Ida', 'David'))).toBe('Everyone is where they should be');
    expect(title(visit('Ida', 'David', done))).toBe('Every visit is done');
    expect(title()).toBe('No visits planned');
  });

  it('fits other days', () => {
    expect(headlineFor([visit('Ida', 'David')], 'future', timeZone).title).toBe('1 visit planned');
    const past = [visit('Ida', 'David', done), visit('Ann', 'David', { status: 'missed' })];
    expect(headlineFor(past, 'past', timeZone).title).toBe('1 of 2 visits completed');
  });
});

it('warns during a visit with an open problem', () => {
  const there = visit('Clara', 'Leela', { status: 'in_progress', checkedInAt: at('09:20') });
  const now = Date.parse(at('09:40'));
  expect([lookOf(there), shortStatus(there, timeZone, now)]).toEqual(['in_progress', 'In 9:20']);
  const forgot = { ...there, problems: ['missing_check_out' as const] };
  expect([lookOf(forgot), shortStatus(forgot, timeZone, now)]).toEqual(['exception', 'Review']);
  const late = visit('Ida', 'David', { status: 'late' });
  expect(shortStatus(late, timeZone, now)).toBe('25 min');
});

it('counts a visit with a problem as to review, not as under way', () => {
  const there = { status: 'in_progress', checkedInAt: at('09:20') } as const;
  expect(
    countLooks([
      visit('Ruth', 'Anita', there),
      visit('Clara', 'Leela', { ...there, problems: ['missing_check_out'] }),
      visit('Arthur', 'Grace', { ...done, status: 'exception', problems: ['outside_fence'] }),
    ]),
  ).toEqual([
    { status: 'in_progress', count: 1 },
    { status: 'exception', count: 2 },
  ]);
});

it('says what each caregiver is doing', () => {
  const [david, leela] = byCaregiver([
    visit('Clara', 'Leela', done),
    visit('Ida', 'David', { status: 'late' }),
    visit('Louis', 'David'),
  ]);
  if (!david || !leela) throw new Error('Two caregivers were expected');
  expect(david.visits).toHaveLength(2);
  expect(doingNow(david, 'today', timeZone)).toEqual({
    text: 'Late to Ida',
    alert: true,
  });
  expect(doingNow(leela, 'today', timeZone).text).toBe('Finished');

  const there = { status: 'in_progress', checkedInAt: at('09:16') } as const;
  const text = (clara: Partial<BoardVisit>) => {
    const visits = [visit('Clara', 'Leela', clara)];
    return doingNow({ caregiver: leela.caregiver, visits }, 'today', timeZone).text;
  };
  expect(text(there)).toBe('With Clara');
  expect(text({ ...there, problems: ['missing_check_out'] })).toBe('No check-out');
});

it('starts the timeline on the hour or half hour where the agency is', () => {
  const axis = timeAxis([visit('Ida', 'David')], timeZone);
  expect(new Date(axis.start).toISOString()).toBe(at('09:00'));
  expect(axis.hours.map((hour) => hour.label).slice(0, 4)).toEqual([
    '9 am',
    '10 am',
    '11 am',
    '12 pm',
  ]);
  expect(axis.hours).toHaveLength(10);

  const later = timeAxis([visit('Ida', 'David', { scheduledStart: at('09:45') })], timeZone);
  expect(new Date(later.start).toISOString()).toBe(at('09:30'));
  expect(later.hours[0]).toEqual({ time: Date.parse(at('10:00')), label: '10 am' });
});

it('tells about a new check-in or check-out, and nothing else', () => {
  const before = [visit('Helen', 'Priya')];
  const there = [visit('Helen', 'Priya', { status: 'in_progress', checkedInAt: at('09:16') })];
  expect(newsBetween(before, there)?.text).toBe('Priya just checked in at Helen’s');
  expect(newsBetween(there, [visit('Helen', 'Priya', done)])?.text).toBe(
    'Priya just checked out from Helen’s',
  );
  expect(newsBetween(before, [visit('Helen', 'Priya', { status: 'late' })])).toBeNull();
});

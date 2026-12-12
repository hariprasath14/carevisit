import { describe, expect, it } from 'vitest';
import type { BoardVisit } from '@carevisit/shared';
import {
  actualText,
  byDay,
  dayTitle,
  filterVisits,
  timesText,
  type VisitFilter,
} from './visit-list';

const timeZone = 'Asia/Kolkata';
const at = (day: number, time: string) => new Date(`2026-12-${day}T${time}:00+05:30`).toISOString();

function visit(client: string, day: number, changes: Partial<BoardVisit> = {}): BoardVisit {
  return {
    id: `${client} ${day}`,
    client: { id: client, name: client, address: '9 Birch Lane', lat: 13, lng: 80 },
    caregiver: { id: 'priya', name: 'Priya Raman', phone: '(555) 010-0140', photo: null },
    serviceType: 'personal_care',
    scheduledStart: at(day, '09:15'),
    scheduledEnd: at(day, '10:15'),
    status: 'scheduled',
    checkedInAt: null,
    checkedOutAt: null,
    problems: [],
    ...changes,
  };
}

describe('finding visits', () => {
  const here = { status: 'in_progress', checkedInAt: at(13, '09:12') } as const;
  const visits = [
    visit('Helen Carter', 13, here),
    visit('Samuel Lee', 13, { ...here, problems: ['outside_fence'] }),
  ];
  const all = { search: '', status: null, caregiverId: null };
  const names = (filter: Partial<VisitFilter>) =>
    filterVisits(visits, { ...all, ...filter }).map(({ client }) => client.name);

  it('looks at the client, the street and the caregiver', () => {
    expect(names({ search: ' helen ' })).toEqual(['Helen Carter']);
    expect(names({ search: 'birch' })).toHaveLength(2);
    expect(names({ search: 'PRIYA' })).toHaveLength(2);
    expect(names({ search: 'nobody' })).toEqual([]);
  });

  it('uses the same status as the badge', () => {
    expect(names({ status: 'in_progress' })).toEqual(['Helen Carter']);
    expect(names({ status: 'exception' })).toEqual(['Samuel Lee']);
  });
});

describe('the days', () => {
  it('start with today, then go back, with days to come at the end', () => {
    const visits = [11, 12, 13, 14, 15].map((day) => visit('Helen', day));
    const dates = byDay(visits, timeZone, '2026-12-13').map(({ date }) => date.slice(-2));
    expect(dates).toEqual(['13', '12', '11', '14', '15']);
  });

  it('have a name when they are near', () => {
    const titles = [11, 12, 13, 14].map((day) => dayTitle(`2026-12-${day}`, '2026-12-13'));
    expect(titles).toEqual([
      'Friday 11 December',
      'Yesterday, Saturday 12 December',
      'Today, Sunday 13 December',
      'Tomorrow, Monday 14 December',
    ]);
  });
});

it('says when the caregiver was there', () => {
  const checkedInAt = at(13, '09:12');
  expect(timesText(timeZone, at(13, '11:30'), at(13, '13:00'))).toBe('11:30 – 1:00 pm');
  expect(actualText(visit('Ida', 13), timeZone)).toBe('Not yet');
  expect(actualText(visit('Ida', 13, { status: 'missed' }), timeZone)).toBe('No check-in');
  expect(actualText(visit('Ida', 13, { checkedInAt }), timeZone)).toBe('9:12 am – now');
  expect(
    actualText(visit('Ida', 13, { checkedInAt, problems: ['missing_check_out'] }), timeZone),
  ).toBe('9:12 am – no check-out');
});

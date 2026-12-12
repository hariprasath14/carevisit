import { describe, expect, it } from 'vitest';
import type { ListedVisit } from '@carevisit/shared';
import {
  filterVisits,
  issueText,
  lateText,
  leftEarlyText,
  timesText,
  troubleText,
  weekGrid,
  type VisitFilter,
} from './visit-list';

const timeZone = 'Asia/Kolkata';
const at = (day: number, time: string) => new Date(`2026-12-${day}T${time}:00+05:30`).toISOString();
const now = Date.parse(at(13, '09:40'));

function visit(client: string, day: number, changes: Partial<ListedVisit> = {}): ListedVisit {
  return {
    id: `${client} ${day}`,
    client: { id: client, name: client, address: '9 Birch Lane', photo: null, lat: 13, lng: 80 },
    caregiver: { id: 'priya', name: 'Priya Raman', phone: '(555) 010-0140', photo: null },
    serviceType: 'personal_care',
    scheduledStart: at(day, '09:15'),
    scheduledEnd: at(day, '10:15'),
    status: 'scheduled',
    checkedInAt: null,
    checkedOutAt: null,
    problems: [],
    issues: [],
    checkIn: null,
    awayM: null,
    isCorrected: false,
    ...changes,
  };
}

describe('choosing visits', () => {
  const here = { status: 'in_progress', checkedInAt: at(13, '09:12') } as const;
  const visits = [
    visit('Helen Carter', 13, here),
    visit('Samuel Lee', 13, { ...here, problems: ['outside_fence'], issues: ['outside_fence'] }),
    visit('Ida Moss', 12, { status: 'done', issues: ['late_check_in'] }),
  ];
  const names = (filter: Partial<VisitFilter>) =>
    filterVisits(visits, filter).map(({ client }) => client.name);

  it('uses the same status as the badge', () => {
    expect(names({ status: 'in_progress' })).toEqual(['Helen Carter']);
    expect(names({ status: 'exception' })).toEqual(['Samuel Lee']);
  });

  it('finds what went wrong, also when it is settled', () => {
    expect(names({ issue: 'late_check_in' })).toEqual(['Ida Moss']);
    expect(names({ issue: 'late_check_in', status: 'missed' })).toEqual([]);
  });

  it('looks at one client or caregiver', () => {
    expect(names({ clientId: 'Samuel Lee' })).toEqual(['Samuel Lee']);
    expect(names({ caregiverId: 'priya' })).toHaveLength(3);
    expect(names({ caregiverId: 'somebody else' })).toEqual([]);
  });
});

it('puts the week in a grid, by name and by day where the agency is', () => {
  const night = visit('Anna', 12, { id: 'night', scheduledStart: at(12, '00:30') });
  const visits = [visit('Walter', 10), visit('Anna', 13), night];
  const week = { from: '2026-12-07', to: '2026-12-13' };
  const byClient = weekGrid(visits, 'client', week, timeZone);
  expect(byClient.map(({ person }) => person.name)).toEqual(['Anna', 'Walter']);
  expect(byClient[0]?.days.map((day) => day.length)).toEqual([0, 0, 0, 0, 0, 1, 1]);
  const [priya, ...more] = weekGrid(visits, 'caregiver', week, timeZone);
  expect(more).toEqual([]);
  expect(priya?.days.flat()).toHaveLength(3);
});

describe('what needs attention', () => {
  const trouble = (changes: Partial<ListedVisit>) => troubleText(visit('Ida', 13, changes), now);

  it('is short, and empty when all is well', () => {
    expect(trouble({})).toBeNull();
    expect(trouble({ status: 'done', issues: ['late_check_in'] })).toBeNull();
    expect(trouble({ status: 'missed' })).toBe('No check-in');
    expect(trouble({ status: 'late' })).toBe('25 min late');
    expect(trouble({ problems: ['missing_check_out'] })).toBe('No check-out');
    expect(trouble({ problems: ['outside_fence'], awayM: 616.4 })).toBe('616 m away');
    expect(
      trouble({
        checkedInAt: at(13, '09:37'),
        problems: ['late_check_in'],
        issues: ['late_check_in'],
      }),
    ).toBe('22 min late');
  });

  it('says how the real times differ from the plan', () => {
    const times = { checkedInAt: at(13, '09:30'), checkedOutAt: at(13, '09:41') };
    expect(lateText(visit('Ida', 13, { ...times, issues: ['late_check_in'] }))).toBe('15 min late');
    expect(lateText(visit('Ida', 13, times))).toBeNull();
    expect(leftEarlyText(visit('Ida', 13, times))).toBe('Left 34 min early');
    expect(leftEarlyText(visit('Ida', 13, { checkedOutAt: at(13, '10:05') }))).toBeNull();
    expect(leftEarlyText(visit('Ida', 13))).toBeNull();
  });
});

it('says how bad a settled problem was, when the page looks for it', () => {
  const away = visit('Ida', 13, { awayM: 420, issues: ['outside_fence'] });
  expect(issueText(away, 'outside_fence')).toBe('420 m away');
  expect(issueText(away, 'late_check_in')).toBeNull();
  expect(issueText(away, null)).toBeNull();
});

it('writes a time span once or twice with its half of the day', () => {
  expect(timesText(timeZone, at(13, '13:00'), at(13, '14:30'))).toBe('1:00 – 2:30 pm');
  expect(timesText(timeZone, at(13, '23:30'), at(14, '00:30'))).toBe('11:30 pm – 12:30 am');
});

import { describe, expect, it } from 'vitest';
import type { HistoryEntry, VisitCheck, VisitDetail } from '@carevisit/shared';
import { checkToShow, historyText, problemsInOrder, problemTitle, queueLine } from './review';

const timeZone = 'Asia/Kolkata';
/** Indian time on 12 December. */
const at = (time: string) => new Date(`2026-12-12T${time}:00+05:30`).toISOString();

const check = (type: VisitCheck['type'], changes: Partial<VisitCheck> = {}): VisitCheck => ({
  type,
  at: at('09:00'),
  lat: 13,
  lng: 80,
  distanceM: 20,
  insideFence: true,
  accuracyM: 12,
  reasonCode: null,
  reasonComment: null,
  ...changes,
});

const visit = (changes: Partial<VisitDetail>): VisitDetail => ({
  id: 'visit',
  client: {
    id: 'arthur',
    name: 'Arthur Bell',
    address: '9 Birch Lane',
    photo: null,
    lat: 13,
    lng: 80,
    fenceRadiusM: 150,
    goodToKnow: null,
  },
  caregiver: { id: 'grace', name: 'Grace Santos', phone: '(555) 010-0143', photo: null },
  serviceType: 'personal_care',
  scheduledStart: at('09:00'),
  scheduledEnd: at('10:00'),
  status: 'exception',
  checkedInAt: at('09:27'),
  checkedOutAt: at('10:05'),
  problems: [],
  reasonSent: false,
  checks: [check('check_in'), check('check_out')],
  tasks: [],
  note: null,
  ...changes,
});

describe('a problem to review', () => {
  it('puts a visit without an end first, because it needs a time', () => {
    const problems: VisitDetail['problems'] = ['weak_gps', 'outside_fence', 'missing_check_out'];
    expect(problemsInOrder(visit({ problems, checkedOutAt: null }))[0]).toBe('missing_check_out');
    expect(problemsInOrder(visit({ problems }))[0]).toBe('outside_fence');
  });

  it('shows the check that was far away, even if only the check-out was', () => {
    const far = check('check_out', { insideFence: false, distanceM: 1940 });
    const one = visit({ problems: ['outside_fence'], checks: [check('check_in'), far] });
    expect(checkToShow(one, 'outside_fence')).toBe(far);
    expect(problemTitle('outside_fence', one)).toBe('Grace checked out away from Arthur’s home');
    expect(queueLine(one, timeZone, Date.parse(at('12:00')))).toBe('1.9 km from the door');
  });

  it('says how late, and which day if it was not today', () => {
    const one = visit({ problems: ['late_check_in', 'weak_gps'] });
    expect(problemTitle('late_check_in', one)).toBe('Grace reached Arthur 27 min late');
    expect(queueLine(one, timeZone, Date.parse(at('12:00')) + 86_400_000)).toBe(
      '12 Dec: Checked in 27 min late, GPS right to within 12 m',
    );
    const hours = visit({ checkedOutAt: at('15:20') });
    expect(problemTitle('missing_check_out', hours)).toBe(
      'Grace checked out from Arthur’s 5 h late',
    );
  });
});

describe('the history', () => {
  const approved = (
    before: Pick<VisitDetail, 'checkedInAt' | 'checkedOutAt'>,
    after: typeof before,
  ): HistoryEntry => ({
    type: 'approved',
    at: at('12:00'),
    by: 'Nina Brooks',
    reason: 'Client told us',
    before,
    after,
  });

  it('tells what the phone recorded', () => {
    const entry: HistoryEntry = {
      type: 'check_in',
      at: at('09:27'),
      by: 'Grace Santos',
      distanceM: 616.4,
    };
    expect(historyText(entry, timeZone)).toBe('Grace checked in, 616 m from the door');
  });

  it('tells when the note was saved', () => {
    const entry: HistoryEntry = { type: 'note', at: at('09:50'), by: 'Grace Santos' };
    expect(historyText(entry, timeZone)).toBe('Grace saved the note');
  });

  it('tells who saw a concern, and what happens next', () => {
    const entry: HistoryEntry = {
      type: 'concerns_seen',
      at: at('11:00'),
      by: 'Nina Brooks',
      concerns: ['Pain in the left leg'],
      nextStep: null,
    };
    expect(historyText(entry, timeZone)).toBe('Nina Brooks saw the concern: pain in the left leg.');
    const two = { ...entry, concerns: ['Ate very little', 'Confused'], nextStep: 'Tell the nurse' };
    expect(historyText(two, timeZone)).toBe(
      'Nina Brooks saw the concerns: ate very little, confused. Next step: Tell the nurse',
    );
  });

  it('tells who changed what, and why', () => {
    const recorded = { checkedInAt: at('09:27'), checkedOutAt: null };
    expect(historyText(approved(recorded, recorded), timeZone)).toBe(
      'Nina Brooks approved the visit. Reason: Client told us',
    );
    const corrected = { checkedInAt: at('09:05'), checkedOutAt: at('13:00') };
    expect(historyText(approved(recorded, corrected), timeZone)).toBe(
      'Nina Brooks approved the visit. Check-in 9:27 am changed to 9:05 am. Check-out set to 1:00 pm. Reason: Client told us',
    );
  });
});

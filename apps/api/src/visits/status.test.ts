import { describe, expect, it } from 'vitest';
import { visitStatus, type VisitTimes } from './status';

const at = (time: string) => new Date(`2026-12-12T${time}:00Z`);
const visit = (changes: Partial<VisitTimes> = {}): VisitTimes => ({
  scheduledStart: at('09:00'),
  scheduledEnd: at('11:00'),
  checkedInAt: null,
  checkedOutAt: null,
  hasOpenException: false,
  ...changes,
});

describe('visitStatus before check-in', () => {
  it.each([
    ['08:00', 'scheduled'],
    ['09:10', 'scheduled'],
    ['09:11', 'late'],
    ['10:00', 'late'],
    ['10:01', 'missed'],
  ])('at %s it is %s', (now, status) => {
    expect(visitStatus(visit(), at(now))).toBe(status);
  });

  it('is missed once a short visit has ended', () => {
    expect(visitStatus(visit({ scheduledEnd: at('09:30') }), at('09:31'))).toBe('missed');
  });
});

describe('visitStatus after check-in', () => {
  it('stays in progress during the visit, even with an open problem', () => {
    const open = visit({ checkedInAt: at('09:20'), hasOpenException: true });
    expect(visitStatus(open, at('12:00'))).toBe('in_progress');
  });

  it('is done after check-out', () => {
    const left = visit({ checkedInAt: at('09:00'), checkedOutAt: at('11:00') });
    expect(visitStatus(left, at('11:01'))).toBe('done');
  });

  it('needs review after check-out with an open problem', () => {
    const left = visit({
      checkedInAt: at('09:20'),
      checkedOutAt: at('11:00'),
      hasOpenException: true,
    });
    expect(visitStatus(left, at('11:01'))).toBe('exception');
  });
});

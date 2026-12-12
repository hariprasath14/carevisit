import { describe, expect, it } from 'vitest';
import type { ConfirmedNote } from '@carevisit/shared';
import { noteFacts, playTime, whenSaved } from './note';

const note: ConfirmedNote = {
  status: 'confirmed',
  id: 'note',
  language: 'ta-IN',
  englishNote: 'They ate half of lunch. Their knee hurts.',
  fields: { pain: 'knee pain', meals: 'half of lunch' },
  concerns: [
    { type: 'eating_less', summary: 'half of lunch left', englishText: null },
    { type: 'pain', summary: 'Knee pain', englishText: 'Their knee hurts.' },
  ],
  hasNewConcerns: true,
  transcript: '…',
  changedNote: null,
  hasRecording: true,
  confirmedBy: 'Priya Raman',
  confirmedAt: '2026-12-12T03:44:00.000Z',
};

describe('a note in the visit panel', () => {
  it('shows every worry first, then only what was mentioned', () => {
    expect(noteFacts(note)).toEqual([
      { name: 'Flagged', value: 'Half of lunch left, knee pain' },
      { name: 'Meals', value: 'Half of lunch' },
      { name: 'Pain', value: 'Knee pain' },
    ]);
    expect(noteFacts({ ...note, concerns: [], fields: {} })).toEqual([]);
  });

  it('says when it was saved, in the agency’s time', () => {
    const saved = Date.parse(note.confirmedAt);
    const at = (hours: number) =>
      whenSaved('Asia/Kolkata', note.confirmedAt, saved + hours * 3.6e6);
    expect(at(1)).toBe('today at 9:14 am');
    expect(at(24)).toBe('12 Dec at 9:14 am');
  });

  it('shows how far a recording is', () => {
    expect([0, 7.4, 59.6, 61].map(playTime)).toEqual(['0:00', '0:07', '1:00', '1:01']);
  });
});

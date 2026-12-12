import { describe, expect, it } from 'vitest';
import { concernsText, cutNote } from './notes';

const parts = (note: string, worries: (string | null)[]) =>
  cutNote(note, worries).map(({ text, isWorry }) => (isWorry ? `[${text}]` : text));

describe('highlighting a worry', () => {
  const note = 'Ate half. The leg hurts. In a good mood.';

  it('cuts the note around it, wherever it is', () => {
    expect(parts(note, ['The leg hurts.'])).toEqual([
      'Ate half. ',
      '[The leg hurts.]',
      ' In a good mood.',
    ]);
    expect(parts(note, ['In a good mood.', 'Ate half.'])).toEqual([
      '[Ate half.]',
      ' The leg hurts. ',
      '[In a good mood.]',
    ]);
  });

  it('never loses or repeats a word', () => {
    const same = ['The leg hurts.', 'leg hurts. In', 'The leg hurts.', 'not there', '', null];
    expect(
      cutNote(note, same)
        .map(({ text }) => text)
        .join(''),
    ).toBe(note);
    expect(parts(note, ['not there', null])).toEqual([note]);
    expect(cutNote('', ['x'])).toEqual([]);
  });
});

describe('the title of some concerns', () => {
  it('reads as one sentence', () => {
    expect(concernsText(['fever'])).toBe('Fever');
    expect(concernsText(['Ate very little', 'Confused'])).toBe('Ate very little, confused');
    expect(concernsText([])).toBe('');
  });
});

import { describe, expect, it, vi } from 'vitest';
import { createFakeTranscriber, createFakeWriter } from './fake';
import type { NoteWriter, WrittenNote } from './services';
import { checkNote, writeNote } from './write-note';

const spoken = 'Comió la mitad. Dijo que le duele la pierna izquierda.';
const good: WrittenNote = {
  meals: 'Half of the meal',
  mobility: null,
  bathing: '  ',
  mood: null,
  medicines_seen_taken: null,
  pain: 'Left leg',
  concerns: [
    {
      type: 'pain',
      summary: 'Pain in the left leg',
      quote: 'le duele la pierna izquierda',
      noteText: 'Le duele la pierna.',
      englishText: 'The left leg hurts.',
    },
  ],
  englishNote: 'Ate half. The left leg hurts.',
  localNote: 'Comió la mitad. Le duele la pierna.',
};
const withQuote = (quote: string): WrittenNote => ({
  ...good,
  concerns: good.concerns.map((concern) => ({ ...concern, quote })),
});
const answers = (...list: unknown[]) => {
  const write = vi.fn<NoteWriter['write']>();
  for (const answer of list) write.mockResolvedValueOnce(answer);
  return { name: 'test', write };
};

describe('checking the AI’s note', () => {
  it('keeps only the fields that were mentioned', () => {
    const note = checkNote(good, spoken);
    expect(note).toMatchObject({ fields: { meals: 'Half of the meal', pain: 'Left leg' } });
    expect(typeof note !== 'string' && Object.keys(note.fields)).toEqual(['meals', 'pain']);
  });

  it('refuses a quote that was never said', () => {
    expect(checkNote(withQuote('se cayó en el baño'), spoken)).toContain('quote');
    expect(checkNote(withQuote('...'), spoken)).toContain('quote');
    // Part of a word is not the caregiver's words either.
    expect(checkNote(withQuote('pierna izq'), spoken)).toContain('quote');
  });

  it('does not mind a different capital, comma or space in a quote', () => {
    expect(typeof checkNote(withQuote('Dijo que  le duele, la pierna'), spoken)).toBe('object');
  });

  it('refuses the wrong shape', () => {
    expect(checkNote({ ...good, pain: undefined }, spoken)).toContain('form');
    expect(checkNote({ ...good, diagnosis: 'x' }, spoken)).toContain('form');
    expect(checkNote('a paragraph', spoken)).toContain('form');
  });

  it('refuses an English part written in the caregiver’s script', () => {
    expect(checkNote({ ...good, meals: 'பாதி சாப்பிட்டார்' }, spoken)).toContain('English');
    expect(checkNote({ ...good, englishNote: 'आधा खाया।' }, spoken)).toContain('English');
  });

  it('finds the sentence of a worry that the AI did not copy exactly', () => {
    const [concern] = good.concerns;
    const concerns = [{ ...concern, englishText: 'the left leg is hurting' }];
    expect(checkNote({ ...good, concerns }, spoken)).toMatchObject({
      concerns: [{ englishText: 'The left leg hurts.' }],
    });
  });

  it('keeps typed English, and highlights in that', () => {
    const typed = 'Ate half. The left leg hurts badly!';
    const concerns = good.concerns.map((one) => ({ ...one, englishText: 'The left leg hurts.' }));
    expect(checkNote({ ...good, concerns }, spoken, typed)).toMatchObject({
      englishNote: typed,
      concerns: [{ englishText: 'The left leg hurts badly!' }],
    });
  });

  it('drops a highlight that is not in the note', () => {
    const concerns = good.concerns.map((concern) => ({
      ...concern,
      noteText: 'Something else',
      englishText: 'Something else',
    }));
    expect(checkNote({ ...good, concerns }, spoken)).toMatchObject({
      concerns: [{ noteText: null, englishText: null }],
    });
  });
});

describe('asking the AI', () => {
  it('asks once more and says what was wrong', async () => {
    const writer = answers(withQuote('se cayó'), good);
    await expect(writeNote(writer, spoken, 'es-US')).resolves.toMatchObject({
      localNote: good.localNote,
    });
    expect(writer.write.mock.calls[1]?.[2]?.mistake).toContain('quote');
  });

  it('gives up after the second bad answer', async () => {
    const writer = answers(withQuote('se cayó'), {}, good);
    await expect(writeNote(writer, spoken, 'es-US')).rejects.toThrow('could not be used');
    expect(writer.write).toHaveBeenCalledTimes(2);
  });

  it.each(['ta-IN', 'hi-IN', 'es-US', 'tl-PH', 'en-US'] as const)(
    'has a stand-in for %s that passes the same checks',
    async (language) => {
      const text = await createFakeTranscriber(0).transcribe(Buffer.alloc(0), 'a.m4a', language);
      const note = await writeNote(createFakeWriter(0), text, language);
      expect(note.concerns).toHaveLength(1);
      expect(note.concerns[0]?.noteText).not.toBeNull();
      expect(note.concerns[0]?.englishText).not.toBeNull();
    },
  );
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { createElevenLabsTranscriber } from './elevenlabs';

const answer = (body: unknown, status = 200) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(body, { status }));
const transcribe = (language: 'ta-IN' | 'tl-PH' = 'ta-IN') =>
  createElevenLabsTranscriber('key').transcribe(Buffer.from('sound'), 'a.m4a', language);

afterEach(() => {
  vi.restoreAllMocks();
});

describe('ElevenLabs', () => {
  it('sends the recording with its language and returns the words', async () => {
    const spy = answer({ text: ' கால் வலிக்குது. ', words: [] });
    expect(await transcribe()).toBe('கால் வலிக்குது.');
    const form = spy.mock.calls[0]?.[1]?.body as FormData;
    expect(form.get('language_code')).toBe('ta');
    expect((form.get('file') as File).name).toBe('a.m4a');
  });

  it('asks for Filipino when the caregiver speaks Tagalog', async () => {
    const spy = answer({ text: '' });
    expect(await transcribe('tl-PH')).toBe('');
    expect((spy.mock.calls[0]?.[1]?.body as FormData).get('language_code')).toBe('fil');
  });

  it('keeps the caregiver’s words out of its errors', async () => {
    answer({ detail: 'private words' }, 401);
    const request = transcribe();
    await expect(request).rejects.toThrow('ElevenLabs answered 401');
    await expect(request).rejects.not.toThrow('private');
  });
});

import { afterEach, describe, expect, it, vi } from 'vitest';
import { createGroqTranscriber, createGroqWriter } from './groq';

const answer = (body: unknown, status = 200) =>
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json(body, { status }));
const sent = (spy: ReturnType<typeof answer>) => spy.mock.calls[0]?.[1];
const segment = (text: string, no_speech_prob = 0, avg_logprob = -0.2) => ({
  text,
  no_speech_prob,
  avg_logprob,
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('Groq', () => {
  it('sends the recording with its language, and drops what Whisper made up for silence', async () => {
    const spy = answer({
      segments: [segment(' வணக்கம்.'), segment(' Thank you.', 0.7, -0.53), segment(' நன்றி.')],
    });
    const audio = Buffer.from('sound');
    const text = await createGroqTranscriber('key').transcribe(audio, 'a.m4a', 'ta-IN');
    expect(text).toBe('வணக்கம். நன்றி.');
    const form = sent(spy)?.body as FormData;
    expect(form.get('language')).toBe('ta');
    expect((form.get('file') as File).name).toBe('a.m4a');
  });

  it('keeps clear speech, even when Whisper was unsure that someone spoke', async () => {
    answer({ segments: [segment(' வணக்கம்.', 0.7, -0.2), segment(' நன்றி.', 0.1, -0.8)] });
    const text = await createGroqTranscriber('key').transcribe(Buffer.from(''), 'a.m4a', 'ta-IN');
    expect(text).toBe('வணக்கம். நன்றி.');
  });

  it('asks for the exact form', async () => {
    const spy = answer({ choices: [{ message: { content: '{"meals":null}' } }] });
    expect(await createGroqWriter('key').write('Thank you', 'en-US')).toEqual({ meals: null });
    const body = JSON.parse(sent(spy)?.body as string) as {
      response_format: { json_schema: { strict: boolean; schema: Record<string, unknown> } };
    };
    const { strict, schema } = body.response_format.json_schema;
    expect(strict).toBe(true);
    // Strict mode needs every field listed, and no others.
    expect(schema.required).toEqual(Object.keys(schema.properties as object));
    expect(schema.additionalProperties).toBe(false);
  });

  it('translates other languages first, and gives the form-filler both', async () => {
    const reply = (content: string) => Response.json({ choices: [{ message: { content } }] });
    const spy = vi
      .spyOn(globalThis, 'fetch')
      .mockResolvedValueOnce(reply('Did not fall.'))
      .mockResolvedValueOnce(reply('{}'));
    await createGroqWriter('key').write('கீழ விழல', 'ta-IN');
    const last = spy.mock.calls[1]?.[1]?.body as string;
    expect(last).toContain('கீழ விழல');
    expect(last).toContain('Did not fall.');
  });

  it('does not translate again when the caregiver typed the English', async () => {
    const spy = answer({ choices: [{ message: { content: '{}' } }] });
    await createGroqWriter('key').write('காசு', 'ta-IN', { english: 'Had a fever.' });
    expect(spy).toHaveBeenCalledTimes(1);
    expect(sent(spy)?.body).toContain('corrected by the caregiver:\\nHad a fever.');
  });

  it('keeps the caregiver’s words out of its errors', async () => {
    answer({ error: 'private words' }, 400);
    const request = createGroqWriter('key').write('private words', 'en-US');
    await expect(request).rejects.toThrow('Groq answered 400');
    await expect(request).rejects.not.toThrow('private');
  });
});

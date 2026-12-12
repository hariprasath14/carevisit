import { z } from 'zod';
import type { SpokenLanguage } from '@carevisit/shared';
import type { Transcriber } from './services';

const API = 'https://api.elevenlabs.io/v1/speech-to-text';
const MODEL = 'scribe_v3';
const GIVE_UP_MS = 60_000;

const codes: Record<SpokenLanguage, string> = {
  'ta-IN': 'ta',
  'hi-IN': 'hi',
  'es-US': 'es',
  'tl-PH': 'fil',
  'en-US': 'en',
};

const answerSchema = z.object({ text: z.string() });

export const createElevenLabsTranscriber = (apiKey: string): Transcriber => ({
  name: MODEL,
  transcribe: async (audio, fileName, language) => {
    const form = new FormData();
    form.append('file', new Blob([new Uint8Array(audio)]), fileName);
    form.append('model_id', MODEL);
    form.append('language_code', codes[language]);
    form.append('temperature', '0');
    // Otherwise a cough or a laugh is written into the text.
    form.append('tag_audio_events', 'false');
    const res = await fetch(API, {
      method: 'POST',
      headers: { 'xi-api-key': apiKey },
      body: form,
      signal: AbortSignal.timeout(GIVE_UP_MS),
    });
    // The answer is left out of the error, because it can repeat what the caregiver said.
    if (!res.ok) throw new Error(`ElevenLabs answered ${res.status}`);
    return answerSchema.parse(await res.json()).text.trim();
  },
});

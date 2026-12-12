import type { SpokenLanguage } from '@carevisit/shared';
import type { NoteWriter, Transcriber, WrittenNote } from './services';

const fields = {
  meals: 'Half of breakfast',
  mobility: 'Walked 10 minutes',
  bathing: 'Helped with bath',
  mood: 'Good',
  medicines_seen_taken: null,
  pain: 'Left leg',
};
const englishNote =
  'Helped with the bath. Half of breakfast was eaten, then a 10 minute walk. Said the left leg hurts. In a good mood.';

/** One made-up note in each language, with the words that are a worry. */
const samples: Record<
  SpokenLanguage,
  { transcript: string; quote: string; localNote: string; noteText: string }
> = {
  'ta-IN': {
    transcript:
      'குளிக்க உதவினேன். காலை உணவு பாதிதான் சாப்பிட்டார். பத்து நிமிடம் நடந்தார், ஆனால் இடது கால் வலிக்கிறது என்று சொன்னார். நல்ல மனநிலையில் இருந்தார்.',
    quote: 'இடது கால் வலிக்கிறது என்று சொன்னார்',
    localNote:
      'குளிக்க உதவினேன். காலை உணவில் பாதி சாப்பிட்டார், 10 நிமிடம் நடந்தார். இடது கால் வலிப்பதாகச் சொன்னார். நல்ல மனநிலையில் இருந்தார்.',
    noteText: 'இடது கால் வலிப்பதாகச் சொன்னார்.',
  },
  'hi-IN': {
    transcript:
      'मैंने नहाने में मदद की। उन्होंने नाश्ता आधा ही खाया। दस मिनट चले, लेकिन कहा कि बाएँ पैर में दर्द है। उनका मूड अच्छा था।',
    quote: 'बाएँ पैर में दर्द है',
    localNote:
      'नहाने में मदद की। उन्होंने आधा नाश्ता खाया और 10 मिनट चले। उन्होंने बताया कि बाएँ पैर में दर्द है। उनका मूड अच्छा था।',
    noteText: 'उन्होंने बताया कि बाएँ पैर में दर्द है।',
  },
  'es-US': {
    transcript:
      'Le ayudé con el baño. Comió solo la mitad del desayuno. Caminamos diez minutos, pero dijo que le duele la pierna izquierda. Estaba de buen humor.',
    quote: 'dijo que le duele la pierna izquierda',
    localNote:
      'Ayudé con el baño. Comió la mitad del desayuno y caminó 10 minutos. Dijo que le duele la pierna izquierda. Estaba de buen humor.',
    noteText: 'Dijo que le duele la pierna izquierda.',
  },
  'tl-PH': {
    transcript:
      'Tinulungan ko siyang maligo. Kalahati lang ng almusal ang kinain niya. Naglakad kami ng sampung minuto, pero sabi niya masakit ang kaliwang binti niya. Maganda ang mood niya.',
    quote: 'masakit ang kaliwang binti niya',
    localNote:
      'Tinulungan sa pagligo. Kalahati ng almusal ang kinain at naglakad nang 10 minuto. Sabi niya masakit ang kaliwang binti niya. Maganda ang mood.',
    noteText: 'Sabi niya masakit ang kaliwang binti niya.',
  },
  'en-US': {
    transcript:
      'I helped with the bath. Only half of breakfast was eaten. We walked for ten minutes, but he said his left leg hurts. He was in a good mood.',
    quote: 'he said his left leg hurts',
    localNote: englishNote,
    noteText: 'Said the left leg hurts.',
  },
};

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Returns a prepared text, whatever was said. The short wait shows the steps on the phone. */
export const createFakeTranscriber = (waitMs = 1500): Transcriber => ({
  name: 'fake',
  transcribe: async (_audio, _fileName, language) => {
    await wait(waitMs);
    return samples[language].transcript;
  },
});

/** Returns the note that belongs to the prepared text, or says plainly that it is a stand-in. */
export const createFakeWriter = (waitMs = 1500): NoteWriter => ({
  name: 'fake',
  write: async (transcript, language, { english } = {}): Promise<WrittenNote> => {
    await wait(waitMs);
    const { quote, localNote, noteText, ...sample } = samples[language];
    if (transcript !== sample.transcript) {
      return {
        meals: null,
        mobility: null,
        bathing: null,
        mood: null,
        medicines_seen_taken: null,
        pain: null,
        concerns: [],
        englishNote:
          english ?? 'This is a stand-in note. Set NOTE_PROVIDER to groq for a real one.',
        localNote: transcript,
      };
    }
    return {
      ...fields,
      concerns: [
        {
          type: 'pain',
          summary: 'Pain in the left leg',
          quote,
          noteText,
          englishText: 'Said the left leg hurts.',
        },
      ],
      englishNote: english ?? englishNote,
      localNote,
    };
  },
});

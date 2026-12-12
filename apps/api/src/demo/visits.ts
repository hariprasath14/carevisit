import type { ConcernType, ExceptionType, NoteFields, ReasonCode } from '@carevisit/shared';

interface DemoNote {
  /** Minutes from the demo hour when the note was confirmed. */
  at: number;
  english: string;
  local: string;
  transcript: string;
  fields: NoteFields;
  concerns?: {
    type: ConcernType;
    summary: string;
    quote: string;
    noteText: string;
    englishText: string;
  }[];
}

/**
 * One visit today. Every time is in minutes from the "demo hour", the next quarter of an
 * hour after the data is created, so the board always has visits in every status.
 */
export interface DemoVisit {
  client: number;
  caregiver: number;
  start: number;
  end: number;
  in?: number;
  out?: number;
  /** How far from the client's home the check-in happened. */
  metres?: number;
  /** How many of the four tasks are done. */
  tasks?: number;
  problem?: { type: ExceptionType; reason?: ReasonCode; comment?: string };
  note?: DemoNote;
}

export const visits: DemoVisit[] = [
  {
    client: 0,
    caregiver: 0,
    start: -120,
    end: -60,
    in: -122,
    out: -60,
    metres: 40,
    tasks: 3,
    note: {
      at: -68,
      english:
        'Helped Robert with his bath. He ate half his breakfast and walked for 10 minutes. He said his left leg hurts. He was in a good mood.',
      local:
        'ராபர்ட்டுக்குக் குளிக்க உதவினேன். காலை உணவில் பாதி சாப்பிட்டார், 10 நிமிடம் நடந்தார். இடது கால் வலிப்பதாகச் சொன்னார். நல்ல மனநிலையில் இருந்தார்.',
      transcript:
        'ராபர்ட் ஐயாவுக்குக் குளிக்க உதவினேன். காலை உணவு பாதிதான் சாப்பிட்டார். பத்து நிமிடம் நடந்தார், ஆனால் இடது கால் வலிக்கிறது என்று சொன்னார். நல்ல மனநிலையில் இருந்தார்.',
      fields: {
        meals: 'Half of breakfast',
        mobility: 'Walked 10 minutes',
        bathing: 'Helped with bath',
        mood: 'Good',
        pain: 'Left leg',
      },
      concerns: [
        {
          type: 'pain',
          summary: 'Pain in the left leg',
          quote: 'இடது கால் வலிக்கிறது என்று சொன்னார்',
          noteText: 'இடது கால் வலிப்பதாகச் சொன்னார்.',
          englishText: 'He said his left leg hurts.',
        },
      ],
    },
  },
  { client: 1, caregiver: 0, start: 0, end: 60 },
  { client: 2, caregiver: 0, start: 180, end: 270 },
  { client: 3, caregiver: 0, start: 330, end: 390 },
  {
    client: 4,
    caregiver: 1,
    start: -180,
    end: -90,
    in: -182,
    out: -89,
    metres: 22,
    tasks: 4,
    note: {
      at: -94,
      english:
        'Helped George with his bath and breakfast. He ate everything and we took a short walk.',
      local: 'जॉर्ज जी को नहाने और नाश्ते में मदद की। उन्होंने पूरा नाश्ता खाया और हम थोड़ी देर टहले।',
      transcript: 'जॉर्ज जी को नहाने और नाश्ते में मदद की। उन्होंने पूरा नाश्ता खाया और हम थोड़ी देर टहले।',
      fields: { meals: 'All of breakfast', mobility: 'Short walk', bathing: 'Helped with bath' },
    },
  },
  { client: 5, caregiver: 1, start: -60, end: 30, in: -58, metres: 31, tasks: 1 },
  { client: 6, caregiver: 1, start: 120, end: 180 },
  {
    client: 7,
    caregiver: 2,
    start: -150,
    end: -90,
    in: -128,
    out: -70,
    metres: 18,
    tasks: 4,
    problem: { type: 'late_check_in', reason: 'transport_delay', comment: 'My bus was late' },
    note: {
      at: -74,
      english:
        'Dorothy was awake and cheerful. I made her breakfast and reminded her about her medicine.',
      local: 'Dorothy estaba despierta y alegre. Le preparé el desayuno y le recordé su medicina.',
      transcript:
        'Dorothy estaba despierta y alegre. Le preparé el desayuno y le recordé su medicina.',
      fields: { meals: 'Breakfast made', mood: 'Cheerful' },
    },
  },
  { client: 8, caregiver: 2, start: -30, end: 60, in: -33, metres: 26, tasks: 1 },
  {
    client: 9,
    caregiver: 3,
    start: -120,
    end: -30,
    in: -119,
    out: -32,
    metres: 620,
    tasks: 3,
    problem: {
      type: 'outside_fence',
      reason: 'client_elsewhere',
      comment: 'Arthur is at his daughter’s house today',
    },
    note: {
      at: -36,
      english: 'Arthur is at his daughter’s house today. I made breakfast and we walked a little.',
      local:
        'Nasa bahay ng anak niya si Arthur ngayon. Naghanda ako ng almusal at naglakad kami nang kaunti.',
      transcript:
        'Nasa bahay ng anak niya si Arthur ngayon. Naghanda ako ng almusal at naglakad kami nang kaunti.',
      fields: { meals: 'Breakfast made', mobility: 'Walked a little' },
    },
  },
  { client: 10, caregiver: 3, start: 60, end: 120 },
  { client: 11, caregiver: 4, start: -30, end: 30 },
  { client: 12, caregiver: 4, start: 150, end: 240 },
  {
    client: 13,
    caregiver: 5,
    start: -180,
    end: -120,
    in: -180,
    metres: 35,
    tasks: 2,
    problem: { type: 'missing_check_out' },
  },
  { client: 14, caregiver: 5, start: 30, end: 90 },
  {
    client: 15,
    caregiver: 6,
    start: -120,
    end: -60,
    in: -120,
    out: -59,
    metres: 15,
    tasks: 4,
    note: {
      at: -64,
      english:
        'Helped Nancy with her bath. She ate only a little soup and said she was not hungry. She was confused about what day it was.',
      local:
        'Ayudé a Nancy con el baño. Solo comió un poco de sopa y dijo que no tenía hambre. Estaba confundida y no sabía qué día era.',
      transcript:
        'Ayudé a Nancy con el baño. Solo comió un poco de sopa y dijo que no tenía hambre. Estaba confundida y no sabía qué día era.',
      fields: { meals: 'Only a little soup', bathing: 'Helped with bath', mood: 'Confused' },
      concerns: [
        {
          type: 'eating_less',
          summary: 'Ate very little',
          quote: 'Solo comió un poco de sopa y dijo que no tenía hambre',
          noteText: 'Solo comió un poco de sopa y dijo que no tenía hambre.',
          englishText: 'She ate only a little soup and said she was not hungry.',
        },
        {
          type: 'confusion',
          summary: 'Confused about the day',
          quote: 'Estaba confundida y no sabía qué día era',
          noteText: 'Estaba confundida y no sabía qué día era.',
          englishText: 'She was confused about what day it was.',
        },
      ],
    },
  },
  { client: 16, caregiver: 6, start: -60, end: 0, in: -57, metres: 44, tasks: 2 },
  { client: 17, caregiver: 6, start: 120, end: 210 },
  { client: 18, caregiver: 7, start: -150, end: -90 },
  { client: 19, caregiver: 7, start: 0, end: 60 },
];

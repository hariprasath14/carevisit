import {
  AnekDevanagari_400Regular,
  AnekDevanagari_500Medium,
  AnekDevanagari_600SemiBold,
} from '@expo-google-fonts/anek-devanagari';
import {
  AnekTamil_400Regular,
  AnekTamil_500Medium,
  AnekTamil_600SemiBold,
} from '@expo-google-fonts/anek-tamil';
import {
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
  InstrumentSans_600SemiBold,
} from '@expo-google-fonts/instrument-sans';
import type { AppLanguage, SpokenLanguage } from '@carevisit/shared';

/** Loaded once when the app opens. */
export const fontFiles = {
  InstrumentSans_400Regular,
  InstrumentSans_500Medium,
  InstrumentSans_600SemiBold,
  AnekTamil_400Regular,
  AnekTamil_500Medium,
  AnekTamil_600SemiBold,
  AnekDevanagari_400Regular,
  AnekDevanagari_500Medium,
  AnekDevanagari_600SemiBold,
};

export type FontWeight = 'regular' | 'medium' | 'semibold';

/** The font for each language. The Tamil and Hindi fonts also have English letters. */
export const fonts: Record<AppLanguage, Record<FontWeight, keyof typeof fontFiles>> = {
  en: {
    regular: 'InstrumentSans_400Regular',
    medium: 'InstrumentSans_500Medium',
    semibold: 'InstrumentSans_600SemiBold',
  },
  ta: {
    regular: 'AnekTamil_400Regular',
    medium: 'AnekTamil_500Medium',
    semibold: 'AnekTamil_600SemiBold',
  },
  hi: {
    regular: 'AnekDevanagari_400Regular',
    medium: 'AnekDevanagari_500Medium',
    semibold: 'AnekDevanagari_600SemiBold',
  },
};

/** The app language whose font has the letters of a spoken language. */
export const fontFor = (language: SpokenLanguage): AppLanguage =>
  language === 'ta-IN' ? 'ta' : language === 'hi-IN' ? 'hi' : 'en';

import type { AppLanguage } from '@carevisit/shared';

const locales: Record<AppLanguage, string> = { en: 'en-GB', ta: 'ta-IN', hi: 'hi-IN' };

/** A day in words, such as "Saturday 12 December" or "சனி, 12 டிசம்பர்". */
export function dayInWords(language: AppLanguage, time: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat(locales[language], {
    timeZone,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).formatToParts(time);
  const part = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((one) => one.type === type)?.value ?? '';
  const weekday = part('weekday') + (language === 'en' ? '' : ',');
  return `${weekday} ${part('day')} ${part('month')}`;
}

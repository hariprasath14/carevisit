import { useLanguage } from '../i18n/use-strings';
import { Text } from './Text';

/** The title of a panel. */
export function SheetTitle({ children }: { children: string }) {
  // Tamil and Hindi need more room for the same words.
  const size = useLanguage() === 'en' ? 26 : 22;
  return (
    <Text
      weight="semibold"
      accessibilityRole="header"
      style={{ flexShrink: 1, fontSize: size, lineHeight: size * 1.35 }}
    >
      {children}
    </Text>
  );
}

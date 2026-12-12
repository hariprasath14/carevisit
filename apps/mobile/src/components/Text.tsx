import { Text as NativeText, type TextProps } from 'react-native';
import { colors, type AppLanguage } from '@carevisit/shared';
import { fonts, type FontWeight } from '../i18n/fonts';
import { useLanguage } from '../i18n/use-strings';

interface Props extends TextProps {
  weight?: FontWeight;
  /** Set this when the words are not in the app's language, such as a person's name. */
  language?: AppLanguage | undefined;
}

/** Text in the CareVisit font. Use this instead of React Native's own Text. */
export function Text({ weight = 'regular', language, style, ...props }: Props) {
  const appLanguage = useLanguage();
  const fontFamily = fonts[language ?? appLanguage][weight];
  return <NativeText {...props} style={[{ fontFamily, fontSize: 16, color: colors.ink }, style]} />;
}

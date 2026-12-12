import { StyleSheet, Text as NativeText, type TextProps } from 'react-native';
import { colors, type AppLanguage } from '@carevisit/shared';
import { fonts, type FontWeight } from '../i18n/fonts';
import { useLanguage } from '../i18n/use-strings';

interface Props extends TextProps {
  weight?: FontWeight;
  /** Set this when the words are not in the app's language, such as a person's name. */
  language?: AppLanguage | undefined;
}

/** The Hindi font has more empty space below its letters than above. This much, per point of size. */
const HINDI_SPACE = 0.25;

/** Text in the CareVisit font. Use this instead of React Native's own Text. */
export function Text({ weight = 'regular', language, style, ...props }: Props) {
  const appLanguage = useLanguage();
  const shown = language ?? appLanguage;
  const { fontSize = 16, ...rest } = StyleSheet.flatten(style) ?? {};
  return (
    <NativeText
      {...props}
      style={[
        { fontFamily: fonts[shown][weight], fontSize, color: colors.ink },
        // The same space above keeps Hindi words level with what is beside them.
        shown === 'hi' && { paddingTop: fontSize * HINDI_SPACE },
        rest,
      ]}
    />
  );
}

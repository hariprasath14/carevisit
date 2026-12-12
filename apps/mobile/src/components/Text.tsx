import { Text as NativeText, type TextProps } from 'react-native';
import { colors } from '@carevisit/shared';

const fonts = {
  regular: 'InstrumentSans_400Regular',
  medium: 'InstrumentSans_500Medium',
  semibold: 'InstrumentSans_600SemiBold',
} as const;

interface Props extends TextProps {
  weight?: keyof typeof fonts;
}

/** Text in the CareVisit font. Use this instead of React Native's own Text. */
export function Text({ weight = 'regular', style, ...props }: Props) {
  return (
    <NativeText
      {...props}
      style={[{ fontFamily: fonts[weight], fontSize: 16, color: colors.ink }, style]}
    />
  );
}

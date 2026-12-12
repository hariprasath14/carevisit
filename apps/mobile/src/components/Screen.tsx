import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, type AppLanguage } from '@carevisit/shared';
import { Text } from './Text';

interface Props {
  title: string;
  titleLanguage?: AppLanguage;
  children: ReactNode;
}

export function Screen({ title, titleLanguage, children }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: colors.white }}
      contentContainerStyle={{
        paddingTop: insets.top + 24,
        paddingHorizontal: 22,
        paddingBottom: 28,
        gap: 8,
      }}
    >
      <Text
        weight="semibold"
        language={titleLanguage}
        accessibilityRole="header"
        style={{ fontSize: 33 }}
      >
        {title}
      </Text>
      {children}
    </ScrollView>
  );
}

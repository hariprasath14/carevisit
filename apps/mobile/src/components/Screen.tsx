import type { ReactNode } from 'react';
import { ScrollView } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@carevisit/shared';
import { Text } from './Text';

export function Screen({ title, children }: { title: string; children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView
      style={{ backgroundColor: colors.white }}
      contentContainerStyle={{ paddingTop: insets.top + 24, paddingHorizontal: 22, gap: 8 }}
    >
      <Text weight="semibold" accessibilityRole="header" style={{ fontSize: 33 }}>
        {title}
      </Text>
      {children}
    </ScrollView>
  );
}

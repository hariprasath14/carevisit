import type { ReactNode } from 'react';
import { RefreshControl, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, type AppLanguage } from '@carevisit/shared';
import { useLanguage } from '../i18n/use-strings';
import { COLUMN, GUTTER } from '../lib/layout';
import { useRefresh } from '../lib/use-refresh';
import { Text } from './Text';

interface Props {
  title: string;
  titleLanguage?: AppLanguage;
  /** A short line above the title. */
  above?: string | undefined;
  /** Runs when the person pulls the screen down. */
  onRefresh?: () => Promise<unknown>;
  children: ReactNode;
}

/** One tab's page: a large title, then the content. */
export function Screen({ title, titleLanguage, above, onRefresh, children }: Props) {
  const insets = useSafeAreaInsets();
  const language = useLanguage();
  const refresh = useRefresh(onRefresh);
  // Tamil and Hindi need more room for the same words.
  const size = (titleLanguage ?? language) === 'en' ? 33 : 27;
  return (
    // The space above stays empty, so nothing scrolls under the clock.
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: colors.white }}>
      <ScrollView
        refreshControl={
          onRefresh && <RefreshControl {...refresh} tintColor={colors.soft} colors={[colors.ink]} />
        }
        contentContainerStyle={{
          width: '100%',
          maxWidth: COLUMN,
          alignSelf: 'center',
          paddingTop: 24,
          paddingHorizontal: GUTTER,
          paddingBottom: 28,
        }}
      >
        {above ? <Text style={{ color: colors.soft }}>{above}</Text> : null}
        <Text
          weight="semibold"
          language={titleLanguage}
          accessibilityRole="header"
          style={{ fontSize: size, lineHeight: size * 1.35, marginBottom: 12 }}
        >
          {title}
        </Text>
        {children}
      </ScrollView>
    </View>
  );
}

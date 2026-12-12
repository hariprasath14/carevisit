import { View } from 'react-native';
import { colors } from '@carevisit/shared';
import { useStrings } from '../i18n/use-strings';
import { isOffline } from '../lib/visits';
import { Text } from './Text';
import { TextLink } from './TextLink';

/** What a screen shows while it loads, or when loading failed. */
export function LoadState({ error, retry }: { error: Error | null; retry: () => unknown }) {
  const words = useStrings();
  if (!error) return <Text style={{ color: colors.soft }}>{words.loading}</Text>;
  return (
    <View accessibilityRole="alert">
      <Text>{isOffline(error) ? words.offline : words.loadFailed}</Text>
      <TextLink
        label={words.tryAgain}
        onPress={() => {
          retry();
        }}
      />
    </View>
  );
}

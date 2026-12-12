import { useQuery } from '@tanstack/react-query';
import { View } from 'react-native';
import { ApiError, colors } from '@carevisit/shared';
import { Screen } from '../../components/Screen';
import { Text } from '../../components/Text';
import { TextLink } from '../../components/TextLink';
import { useStrings } from '../../i18n/use-strings';
import { api } from '../../lib/api';

export default function TodayScreen() {
  const words = useStrings();
  const today = useQuery({
    queryKey: ['visits', 'today'],
    queryFn: ({ signal }) => api.caregiverVisits(signal),
  });
  const offline = today.error instanceof ApiError && today.error.status === null;

  return (
    <Screen title={words.today}>
      {today.isSuccess ? (
        <Text style={{ color: colors.soft }}>{words.visitsToday(today.data.visits.length)}</Text>
      ) : today.isError ? (
        <View accessibilityRole="alert">
          <Text>{offline ? words.offline : words.loadFailed}</Text>
          <TextLink label={words.tryAgain} onPress={() => void today.refetch()} />
        </View>
      ) : (
        <Text style={{ color: colors.soft }}>{words.loading}</Text>
      )}
    </Screen>
  );
}

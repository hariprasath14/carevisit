import { colors } from '@carevisit/shared';
import { Screen } from '../../components/Screen';
import { Text } from '../../components/Text';
import { useStrings } from '../../i18n/use-strings';

export default function ScheduleScreen() {
  const words = useStrings();
  return (
    <Screen title={words.schedule}>
      <Text style={{ color: colors.soft }}>{words.scheduleSoon}</Text>
    </Screen>
  );
}

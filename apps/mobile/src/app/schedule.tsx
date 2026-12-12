import { colors } from '@carevisit/shared';
import { Screen } from '../components/Screen';
import { Text } from '../components/Text';

export default function ScheduleScreen() {
  return (
    <Screen title="Schedule">
      <Text style={{ color: colors.soft }}>Your week will appear here.</Text>
    </Screen>
  );
}

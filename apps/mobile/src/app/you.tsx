import { colors } from '@carevisit/shared';
import { Screen } from '../components/Screen';
import { Text } from '../components/Text';

export default function YouScreen() {
  return (
    <Screen title="You">
      <Text style={{ color: colors.soft }}>Your profile and language will appear here.</Text>
    </Screen>
  );
}

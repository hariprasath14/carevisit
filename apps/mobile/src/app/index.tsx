import { View } from 'react-native';
import { colors, doorPalettes } from '@carevisit/shared';
import { Door } from '../components/Door';
import { Screen } from '../components/Screen';
import { SetupStatus } from '../components/SetupStatus';
import { Text } from '../components/Text';

export default function TodayScreen() {
  return (
    <Screen title="Today">
      <Text style={{ color: colors.soft }}>Your visits will appear here.</Text>
      <View style={{ flexDirection: 'row', gap: 12, marginTop: 20 }}>
        {doorPalettes.slice(0, 4).map((palette) => (
          <View key={palette.door} style={{ borderRadius: 16, overflow: 'hidden' }}>
            <Door palette={palette} width={68} />
          </View>
        ))}
      </View>
      <SetupStatus />
    </Screen>
  );
}

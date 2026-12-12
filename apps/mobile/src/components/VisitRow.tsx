import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { clockIn, colors, type VisitSummary } from '@carevisit/shared';
import { useStrings } from '../i18n/use-strings';
import { isFinished } from '../lib/visits';
import { FrontDoor } from './FrontDoor';
import { Icon } from './Icon';
import { Text } from './Text';

/** One visit in a list. A finished visit has a tick where the time was. */
export function VisitRow({ visit, timeZone }: { visit: VisitSummary; timeZone: string }) {
  const words = useStrings();
  const finished = isFinished(visit.status);
  const time = clockIn(timeZone, new Date(visit.scheduledStart));
  return (
    <Link href={{ pathname: '/visit/[id]', params: { id: visit.id } }} asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${visit.client.name}, ${time}${finished ? `, ${words.taskDone}` : ''}`}
        style={styles.row}
      >
        <View style={styles.door}>
          <FrontDoor client={visit.client} width={62} height={78} view="door" />
        </View>
        <View style={{ flex: 1 }}>
          <Text language="en" weight="semibold" style={{ fontSize: 17 }}>
            {visit.client.name}
          </Text>
          <Text language="en" style={{ fontSize: 15, color: colors.soft }}>
            {visit.client.address}
          </Text>
        </View>
        {finished ? (
          <Icon name="check" size={22} strokeWidth={2.4} />
        ) : (
          <Text language="en" weight="medium" style={{ fontSize: 15 }}>
            {time}
          </Text>
        )}
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 9 },
  door: { borderRadius: 18, overflow: 'hidden' },
});

import { useQuery } from '@tanstack/react-query';
import { StyleSheet, View } from 'react-native';
import { colors } from '@carevisit/shared';
import { apiUrl, getHealth } from '../lib/api';
import { Text } from './Text';

/** Shows whether the phone can reach the API and database. Removed once real visits load. */
export function SetupStatus() {
  const health = useQuery({
    queryKey: ['health'],
    queryFn: ({ signal }) => getHealth(signal),
    refetchInterval: 5000,
    retry: false,
  });

  const rows = [
    { name: 'API', ok: health.isSuccess },
    { name: 'Database', ok: health.data?.database === 'ok' },
  ];

  return (
    <View style={{ marginTop: 20 }}>
      {rows.map(({ name, ok }) => (
        <View key={name} style={styles.row}>
          <Text>{name}</Text>
          <Text weight={ok ? 'semibold' : 'regular'} style={ok ? null : styles.soft}>
            {health.isPending ? 'Checking' : ok ? 'Connected' : 'Not connected'}
          </Text>
        </View>
      ))}
      {health.isError ? <Text style={styles.soft}>Tried {apiUrl}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderColor: colors.hair,
    paddingVertical: 16,
  },
  soft: { color: colors.soft },
});

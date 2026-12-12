import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { addDays, colors, todayIn, weekOf } from '@carevisit/shared';
import { LoadState } from '../../components/LoadState';
import { Screen } from '../../components/Screen';
import { Text } from '../../components/Text';
import { TextLink } from '../../components/TextLink';
import { VisitRow } from '../../components/VisitRow';
import { dayInWords } from '../../i18n/day';
import { useLanguage, useStrings } from '../../i18n/use-strings';
import { useSessionState } from '../../lib/session';
import { useNow } from '../../lib/use-now';
import { useVisits } from '../../lib/visits';

export default function ScheduleScreen() {
  const timeZone = useSessionState().session?.user.agency.timeZone;
  return timeZone ? <Schedule timeZone={timeZone} /> : null;
}

function Schedule({ timeZone }: { timeZone: string }) {
  const words = useStrings();
  const language = useLanguage();
  const today = todayIn(timeZone, useNow());
  // Nothing picked means today, so the page is right again after midnight.
  const [picked, setPicked] = useState<string | null>(null);
  const date = picked ?? today;
  const day = useVisits(date);
  const showsThisWeek = weekOf(today).includes(date);

  return (
    <Screen title={words.schedule} onRefresh={day.refetch}>
      <View accessibilityRole="radiogroup" style={styles.week}>
        {weekOf(date).map((one, i) => {
          const selected = one === date;
          return (
            <Pressable
              key={one}
              role="radio"
              aria-checked={selected}
              accessibilityLabel={dayInWords(language, new Date(`${one}T00:00:00Z`), 'UTC')}
              onPress={() => {
                setPicked(one === today ? null : one);
              }}
              style={[styles.day, selected && { backgroundColor: colors.ink }]}
            >
              <Text style={{ fontSize: 13, color: selected ? '#cfcfd8' : colors.soft }}>
                {words.weekdays[i]}
              </Text>
              <Text
                language="en"
                weight="semibold"
                style={{ fontSize: 19, color: selected ? colors.white : colors.ink }}
              >
                {Number(one.slice(8))}
              </Text>
              <View
                style={[
                  styles.today,
                  one === today && { backgroundColor: selected ? colors.white : colors.ink },
                ]}
              />
            </Pressable>
          );
        })}
      </View>

      {day.data ? (
        day.data.visits.length ? (
          day.data.visits.map((visit) => (
            <VisitRow key={visit.id} visit={visit} timeZone={timeZone} />
          ))
        ) : (
          <View style={styles.off}>
            <Text weight="semibold" style={{ fontSize: 19 }}>
              {words.dayOff}
            </Text>
          </View>
        )
      ) : (
        <LoadState error={day.error} retry={day.refetch} />
      )}

      <TextLink
        label={showsThisWeek ? words.nextWeek : words.thisWeek}
        onPress={() => {
          setPicked(showsThisWeek ? (weekOf(addDays(today, 7))[0] ?? null) : null);
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', gap: 4, marginHorizontal: -6, marginBottom: 14 },
  day: {
    flex: 1,
    alignItems: 'center',
    gap: 3,
    borderRadius: 20,
    paddingTop: 11,
    paddingBottom: 9,
  },
  today: { width: 5, height: 5, borderRadius: 3 },
  off: { paddingVertical: 24 },
});

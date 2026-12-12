import { Link } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';
import { clockIn, colors, hourIn, type VisitSummary } from '@carevisit/shared';
import { LargeClientPicture } from '../../components/ClientPicture';
import { FrontDoor } from '../../components/FrontDoor';
import { LoadState } from '../../components/LoadState';
import { Screen } from '../../components/Screen';
import { SectionTitle } from '../../components/SectionTitle';
import { Text } from '../../components/Text';
import { VisitRow } from '../../components/VisitRow';
import { dayInWords } from '../../i18n/day';
import type { Strings } from '../../i18n/strings';
import { useLanguage, useStrings } from '../../i18n/use-strings';
import { GUTTER, useColumnWidth } from '../../lib/layout';
import { useSessionState } from '../../lib/session';
import { useNow } from '../../lib/use-now';
import { firstName, isFinished, useVisits } from '../../lib/visits';

/** The short line on the door, such as "Starts in 15 min". */
function tagFor(visit: VisitSummary, words: Strings, now: Date): string {
  if (visit.status === 'in_progress') return words.withClient(firstName(visit.client.name));
  const minutes = Math.ceil((Date.parse(visit.scheduledStart) - now.getTime()) / 60_000);
  if (visit.status === 'late') return words.lateBy(Math.max(1, -minutes));
  return minutes <= 60 ? words.startsIn(minutes) : words.nextVisit;
}

export default function TodayScreen() {
  const words = useStrings();
  const language = useLanguage();
  const now = useNow();
  const user = useSessionState().session?.user;
  const today = useVisits();
  if (!user) return null;

  const { timeZone } = user.agency;

  const visits = today.data?.visits ?? [];
  const open = visits.filter(({ status }) => !isFinished(status) && status !== 'missed');
  const next = open.find(({ status }) => status === 'in_progress') ?? open[0];
  const groups = [
    { title: words.laterToday, visits: open.filter((visit) => visit !== next) },
    { title: words.missed, visits: visits.filter(({ status }) => status === 'missed') },
    { title: words.finished, visits: visits.filter(({ status }) => isFinished(status)) },
  ];

  return (
    <Screen
      above={dayInWords(language, now, timeZone)}
      title={words.greeting(hourIn(timeZone, now), firstName(user.name))}
      onRefresh={today.refetch}
    >
      {today.data ? (
        <>
          {next ? (
            <NextVisit visit={next} tag={tagFor(next, words, now)} timeZone={timeZone} />
          ) : (
            <Text style={{ fontSize: 19 }}>{visits.length ? words.allDone : words.dayOff}</Text>
          )}
          {groups.map(({ title, visits: group }) =>
            group.length ? (
              <View key={title}>
                <SectionTitle>{title}</SectionTitle>
                {group.map((visit) => (
                  <VisitRow key={visit.id} visit={visit} timeZone={timeZone} />
                ))}
              </View>
            ) : null,
          )}
        </>
      ) : (
        <LoadState error={today.error} retry={today.refetch} />
      )}
    </Screen>
  );
}

interface NextVisitProps {
  visit: VisitSummary;
  tag: string;
  timeZone: string;
}

/** The large front door at the top of the day. */
function NextVisit({ visit, tag, timeZone }: NextVisitProps) {
  const width = useColumnWidth() - GUTTER * 2;
  const time = clockIn(timeZone, new Date(visit.scheduledStart));
  return (
    <Link href={{ pathname: '/visit/[id]', params: { id: visit.id } }} asChild>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${tag}. ${visit.client.name}, ${time}, ${visit.client.address}`}
      >
        <View style={styles.picture}>
          <FrontDoor
            client={visit.client}
            width={width}
            height={328}
            open={visit.status === 'in_progress'}
          />
          <View style={styles.tag}>
            <Text weight="semibold" style={{ fontSize: 14, color: colors.white }}>
              {tag}
            </Text>
          </View>
        </View>
        <LargeClientPicture client={visit.client} style={styles.client} />
        <View style={styles.caption}>
          <View style={{ flex: 1 }}>
            <Text language="en" weight="semibold" style={styles.large}>
              {visit.client.name}
            </Text>
            <Text language="en" style={{ color: colors.soft, marginTop: 2 }}>
              {visit.client.address}
            </Text>
          </View>
          <Text language="en" weight="semibold" style={styles.large}>
            {time}
          </Text>
        </View>
      </Pressable>
    </Link>
  );
}

const styles = StyleSheet.create({
  picture: { borderRadius: 30, overflow: 'hidden' },
  tag: {
    position: 'absolute',
    left: 14,
    top: 14,
    borderRadius: 99,
    paddingHorizontal: 14,
    paddingVertical: 7,
    backgroundColor: colors.ink,
  },
  // Clear of the door picture's round corner.
  client: { marginLeft: 15 },
  caption: { flexDirection: 'row', gap: 14, paddingTop: 8 },
  large: { fontSize: 25, lineHeight: 31, letterSpacing: -0.3 },
});

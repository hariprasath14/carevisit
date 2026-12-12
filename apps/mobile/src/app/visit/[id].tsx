import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clockIn, colors, type VisitDetail } from '@carevisit/shared';
import { CheckSheet } from '../../components/CheckSheet';
import { LargeClientPicture } from '../../components/ClientPicture';
import { FrontDoor } from '../../components/FrontDoor';
import { Icon } from '../../components/Icon';
import { LoadState } from '../../components/LoadState';
import { NoteRow } from '../../components/NoteRow';
import { SectionTitle } from '../../components/SectionTitle';
import { Text } from '../../components/Text';
import { TextLink } from '../../components/TextLink';
import { NextVisitAction, VisitActions } from '../../components/VisitActions';
import { PlainTask, TaskList } from '../../components/VisitTasks';
import { VoiceNoteSheet } from '../../components/VoiceNoteSheet';
import { useLanguage, useStrings } from '../../i18n/use-strings';
import { COLUMN, GUTTER, useColumnWidth } from '../../lib/layout';
import { useSessionState } from '../../lib/session';
import { useRefresh } from '../../lib/use-refresh';
import { useCheck } from '../../lib/use-check';
import { useVoiceNote, type VoiceNote } from '../../lib/use-voice-note';
import { firstName, useKnownVisit, useVisit } from '../../lib/visits';

/** How far the white sheet covers the bottom of the picture. */
const OVERLAP = 30;
const DOOR_HEIGHT = 360;

/** Opens the phone's maps app, or its website, with the way to the client's door. */
function openDirections({ lat, lng }: VisitDetail['client']): void {
  void Linking.openURL(
    `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(`${lat},${lng}`)}`,
  );
}

export default function VisitScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const words = useStrings();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const width = useColumnWidth();
  const timeZone = useSessionState().session?.user.agency.timeZone ?? 'UTC';
  const query = useVisit(id);
  const refresh = useRefresh(query.refetch);
  const known = useKnownVisit(id);
  const visit = query.data;
  const summary = visit ?? known;
  const underWay = summary?.status === 'in_progress';
  const check = useCheck(id);
  const voiceNote = useVoiceNote(id, Boolean(visit?.checkedInAt));
  // The summary shows only right after checking out on this page.
  const [wasUnderWay, setWasUnderWay] = useState(false);
  const [isPastDoor, setIsPastDoor] = useState(false);
  if (underWay && !wasUnderWay) setWasUnderWay(true);
  const justFinished = wasUnderWay && Boolean(visit?.checkedOutAt);

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <ScrollView
        style={{ flex: 1 }}
        refreshControl={
          <RefreshControl {...refresh} tintColor={colors.ink} colors={[colors.ink]} />
        }
        contentContainerStyle={styles.page}
        scrollEventThrottle={32}
        onScroll={({ nativeEvent }) => {
          setIsPastDoor(nativeEvent.contentOffset.y > DOOR_HEIGHT - OVERLAP);
        }}
      >
        {summary ? (
          <FrontDoor
            client={summary.client}
            width={width}
            height={DOOR_HEIGHT + insets.top}
            open={underWay}
          />
        ) : (
          <View style={{ height: 70 + insets.top + OVERLAP }} />
        )}
        <View style={[styles.sheet, { paddingTop: summary ? 0 : 26, paddingBottom: 40 }]}>
          {summary ? <LargeClientPicture client={summary.client} style={styles.client} /> : null}
          {visit && justFinished ? (
            <Summary visit={visit} timeZone={timeZone} voiceNote={voiceNote} />
          ) : visit ? (
            <Details visit={visit} timeZone={timeZone} voiceNote={voiceNote} />
          ) : (
            <>
              {summary ? <ClientName name={summary.client.name} /> : null}
              <LoadState error={query.error} retry={query.refetch} />
            </>
          )}
        </View>
      </ScrollView>
      {visit && justFinished ? (
        <NextVisitAction timeZone={timeZone} />
      ) : visit ? (
        <VisitActions
          visit={visit}
          timeZone={timeZone}
          onCheckIn={check.checkIn}
          noteToDo={voiceNote.toDo}
          onNote={voiceNote.open}
          onCheckOut={check.checkOut}
        />
      ) : null}
      {visit && check.step ? (
        <CheckSheet
          visit={visit}
          timeZone={timeZone}
          type={check.type}
          step={check.step}
          onClose={check.close}
          onRetry={check.retry}
          onSendReason={check.sendReason}
        />
      ) : null}
      {visit && voiceNote.isOpen ? <VoiceNoteSheet visit={visit} voiceNote={voiceNote} /> : null}
      {/* Keeps the words that scroll by away from the clock. */}
      {isPastDoor ? <View style={[styles.clock, { height: insets.top }]} /> : null}
      <Pressable
        role="button"
        accessibilityLabel={words.back}
        onPress={() => {
          if (router.canGoBack()) router.back();
          else router.replace('/');
        }}
        style={[styles.back, { top: insets.top + 12 }]}
      >
        <Icon name="back" />
      </Pressable>
    </View>
  );
}

function ClientName({ name }: { name: string }) {
  return (
    <Text language="en" weight="semibold" accessibilityRole="header" style={styles.name}>
      {name}
    </Text>
  );
}

interface DetailsProps {
  visit: VisitDetail;
  timeZone: string;
  voiceNote: VoiceNote;
}

function Details({ visit, timeZone, voiceNote }: DetailsProps) {
  const words = useStrings();
  const language = useLanguage();
  const { client, checkedInAt, checkedOutAt } = visit;
  const clock = (time: string) => clockIn(timeZone, new Date(time));
  const underWay = checkedInAt !== null && checkedOutAt === null;

  return (
    <>
      {underWay ? (
        <>
          <Text
            weight="semibold"
            accessibilityRole="header"
            style={language === 'en' ? styles.name : styles.longName}
          >
            {words.withClient(firstName(client.name))}
          </Text>
          <Text style={styles.line}>{words.since(clock(checkedInAt))}</Text>
        </>
      ) : (
        <>
          <ClientName name={client.name} />
          <Text style={styles.line}>
            {words.services[visit.serviceType]}, {clock(checkedInAt ?? visit.scheduledStart)} –{' '}
            {clock(checkedOutAt ?? visit.scheduledEnd)}
          </Text>
          <View style={styles.address}>
            <Text language="en" style={{ flex: 1 }}>
              {client.address}
            </Text>
            <TextLink
              label={words.directions}
              onPress={() => {
                openDirections(client);
              }}
            />
          </View>
        </>
      )}

      {client.goodToKnow && !checkedInAt ? (
        <>
          <SectionTitle>{words.goodToKnow}</SectionTitle>
          <Text language="en" style={{ lineHeight: 24 }}>
            {client.goodToKnow}
          </Text>
        </>
      ) : null}

      <SectionTitle>{words.whatToDo}</SectionTitle>
      {underWay ? (
        <TaskList visitId={visit.id} tasks={visit.tasks} />
      ) : (
        visit.tasks.map((task) => (
          <PlainTask key={task.id} task={task} finished={checkedOutAt !== null} />
        ))
      )}
      <NoteRow voiceNote={voiceNote} timeZone={timeZone} />
    </>
  );
}

/** What the caregiver did, right after checking out. */
function Summary({ visit, timeZone, voiceNote }: DetailsProps) {
  const words = useStrings();
  const language = useLanguage();
  const { client, checkedInAt, checkedOutAt, tasks } = visit;
  const clock = (time: string | null) => (time ? clockIn(timeZone, new Date(time)) : '');
  return (
    <View accessibilityLiveRegion="polite">
      <Text
        weight="semibold"
        accessibilityRole="header"
        style={language === 'en' ? styles.name : styles.longName}
      >
        {words.doneAt(firstName(client.name))}
      </Text>
      <Text style={styles.line}>
        {clock(checkedInAt)} – {clock(checkedOutAt)}
      </Text>
      <Text style={styles.line}>
        {words.tasksDone(tasks.filter((task) => task.done).length, tasks.length)}
      </Text>
      {visit.reasonSent ? (
        <Text style={{ fontSize: 17, marginTop: 14 }}>{words.reasonSent}</Text>
      ) : null}
      <NoteRow voiceNote={voiceNote} timeZone={timeZone} />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, width: '100%', maxWidth: COLUMN, alignSelf: 'center' },
  sheet: {
    flexGrow: 1,
    marginTop: -OVERLAP,
    borderTopLeftRadius: OVERLAP,
    borderTopRightRadius: OVERLAP,
    paddingHorizontal: GUTTER,
    backgroundColor: colors.white,
  },
  clock: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: colors.white },
  back: {
    position: 'absolute',
    left: 18,
    width: 46,
    height: 46,
    borderRadius: 23,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  client: { marginBottom: 8 },
  name: { fontSize: 30, lineHeight: 37, letterSpacing: -0.4 },
  longName: { fontSize: 27, lineHeight: 37 },
  line: { fontSize: 17, color: colors.soft, marginTop: 4 },
  address: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 12,
    borderBottomWidth: 1,
    borderColor: colors.hair,
    paddingBottom: 6,
  },
});

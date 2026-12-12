import { useLocalSearchParams, useRouter } from 'expo-router';
import { Linking, Pressable, RefreshControl, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clockIn, colors, type VisitDetail, type VisitTask } from '@carevisit/shared';
import { FrontDoor } from '../../components/FrontDoor';
import { Icon } from '../../components/Icon';
import { LoadState } from '../../components/LoadState';
import { SectionTitle } from '../../components/SectionTitle';
import { Text } from '../../components/Text';
import { TextLink } from '../../components/TextLink';
import { useLanguage, useStrings } from '../../i18n/use-strings';
import { COLUMN, GUTTER, useColumnWidth } from '../../lib/layout';
import { useSessionState } from '../../lib/session';
import { useRefresh } from '../../lib/use-refresh';
import { useKnownVisit, useSetTask, useVisit } from '../../lib/visits';

/** How far the white sheet covers the bottom of the picture. */
const OVERLAP = 30;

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

  return (
    <View style={{ flex: 1, backgroundColor: colors.white }}>
      <ScrollView
        refreshControl={
          <RefreshControl {...refresh} tintColor={colors.ink} colors={[colors.ink]} />
        }
        contentContainerStyle={styles.page}
      >
        {summary ? (
          <FrontDoor
            client={summary.client}
            width={width}
            height={360 + insets.top}
            open={underWay}
          />
        ) : (
          <View style={{ height: 70 + insets.top + OVERLAP }} />
        )}
        <View style={[styles.sheet, { paddingBottom: insets.bottom + 40 }]}>
          {visit ? (
            <Details visit={visit} timeZone={timeZone} />
          ) : (
            <>
              {summary ? <ClientName name={summary.client.name} /> : null}
              <LoadState error={query.error} retry={query.refetch} />
            </>
          )}
        </View>
      </ScrollView>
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

function Details({ visit, timeZone }: { visit: VisitDetail; timeZone: string }) {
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
            {words.withClient(client.name.split(' ')[0] ?? client.name)}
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
    </>
  );
}

function TaskName({ task, muted = false }: { task: VisitTask; muted?: boolean }) {
  const name = useStrings().tasks[task.key];
  return (
    <Text
      language={name ? undefined : 'en'}
      style={{ flex: 1, fontSize: 18, color: muted ? colors.soft : colors.ink }}
    >
      {name ?? task.label}
    </Text>
  );
}

/** A task to read: before the visit, or after it with what was done. */
function PlainTask({ task, finished }: { task: VisitTask; finished: boolean }) {
  const words = useStrings();
  return (
    <View style={styles.plainTask}>
      <TaskName task={task} muted={finished && !task.done} />
      {finished ? (
        task.done ? (
          <View accessible accessibilityLabel={words.taskDone}>
            <Icon name="check" size={22} strokeWidth={2.4} />
          </View>
        ) : (
          <Text style={{ fontSize: 15, color: colors.soft }}>{words.taskNotDone}</Text>
        )
      ) : null}
    </View>
  );
}

/** The tasks to tick during the visit. */
function TaskList({ visitId, tasks }: { visitId: string; tasks: VisitTask[] }) {
  const words = useStrings();
  const setTask = useSetTask(visitId);
  return (
    <>
      {tasks.map((task) => (
        <Pressable
          key={task.id}
          role="checkbox"
          aria-checked={task.done}
          accessibilityLabel={words.tasks[task.key] ?? task.label}
          onPress={() => {
            setTask.mutate({ taskId: task.id, done: !task.done });
          }}
          style={styles.task}
        >
          <View style={[styles.circle, task.done && styles.circleDone]}>
            {task.done ? (
              <Icon name="check" size={18} strokeWidth={3} color={colors.white} />
            ) : null}
          </View>
          <TaskName task={task} muted={task.done} />
        </Pressable>
      ))}
      {setTask.isError ? (
        <Text
          weight="medium"
          accessibilityRole="alert"
          style={{ color: colors.alert, marginTop: 14 }}
        >
          {words.taskNotSaved}
        </Text>
      ) : null}
    </>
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
    paddingTop: 26,
    backgroundColor: colors.white,
  },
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
  plainTask: { flexDirection: 'row', alignItems: 'center', gap: 16, minHeight: 40 },
  task: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
    minHeight: 60,
    borderBottomWidth: 1,
    borderColor: colors.hair,
  },
  circle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    borderColor: '#8b8b99',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleDone: { backgroundColor: colors.ink, borderColor: colors.ink },
});

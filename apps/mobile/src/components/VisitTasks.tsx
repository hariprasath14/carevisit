import { Pressable, StyleSheet, View } from 'react-native';
import { colors, type VisitTask } from '@carevisit/shared';
import { useStrings } from '../i18n/use-strings';
import { useSetTask } from '../lib/visits';
import { Icon } from './Icon';
import { Text } from './Text';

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
export function PlainTask({ task, finished }: { task: VisitTask; finished: boolean }) {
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
export function TaskList({ visitId, tasks }: { visitId: string; tasks: VisitTask[] }) {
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

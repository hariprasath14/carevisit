import { useRouter } from 'expo-router';
import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  checkInOpensAt,
  checkInWindow,
  clockIn,
  colors,
  todayIn,
  type VisitDetail,
} from '@carevisit/shared';
import { useStrings } from '../i18n/use-strings';
import { COLUMN, GUTTER } from '../lib/layout';
import { useNow } from '../lib/use-now';
import { firstName, isFinished, useVisits } from '../lib/visits';
import { Button } from './Button';
import { Text } from './Text';

interface VisitActionsProps {
  visit: VisitDetail;
  timeZone: string;
  onCheckIn: () => void;
  /** True while there is no note yet. Recording one is then the main button. */
  needsNote: boolean;
  onRecord: () => void;
  /** Gets the number of tasks that are not ticked yet. */
  onCheckOut: (unticked: number) => void;
}

/** The button that stays at the bottom of a visit, if there is something to do now. */
export function VisitActions({
  visit,
  timeZone,
  onCheckIn,
  needsNote,
  onRecord,
  onCheckOut,
}: VisitActionsProps) {
  const words = useStrings();
  const now = useNow();
  if (visit.checkedOutAt) return null;

  if (visit.checkedInAt) {
    const unticked = visit.tasks.filter((task) => !task.done).length;
    return (
      <Bar>
        {needsNote ? <Button label={words.recordNote} onPress={onRecord} /> : null}
        <Button
          quiet={needsNote}
          label={words.checkOut}
          onPress={() => {
            onCheckOut(unticked);
          }}
        />
      </Bar>
    );
  }

  const window = checkInWindow(visit, now);
  if (window === 'open') {
    return (
      <Bar>
        <Button label={words.checkIn} onPress={onCheckIn} />
      </Bar>
    );
  }

  const opens = checkInOpensAt(visit);
  const opensToday = todayIn(timeZone, opens) === todayIn(timeZone, now);
  if (window === 'early' && !opensToday) return null;
  return (
    <Bar>
      <Text style={{ textAlign: 'center', color: colors.soft }}>
        {window === 'early' ? words.checkInFrom(clockIn(timeZone, opens)) : words.checkInClosed}
      </Text>
    </Bar>
  );
}

/** After a check-out: what comes next today. */
export function NextVisitAction({ timeZone }: { timeZone: string }) {
  const words = useStrings();
  const router = useRouter();
  const visits = useVisits().data?.visits ?? [];
  const next = visits.find(({ status }) => !isFinished(status) && status !== 'missed');
  return (
    <Bar>
      <Button
        label={
          next
            ? words.nextIs(
                firstName(next.client.name),
                clockIn(timeZone, new Date(next.scheduledStart)),
              )
            : words.backToToday
        }
        onPress={() => {
          router.dismissTo('/');
        }}
      />
    </Bar>
  );
}

function Bar({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return <View style={[styles.bar, { paddingBottom: insets.bottom + 18 }]}>{children}</View>;
}

const styles = StyleSheet.create({
  bar: {
    width: '100%',
    maxWidth: COLUMN,
    alignSelf: 'center',
    paddingHorizontal: GUTTER,
    paddingTop: 12,
    backgroundColor: colors.white,
  },
});

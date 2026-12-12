import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';
import { clockIn, colors, todayIn } from '@carevisit/shared';
import { dayInWords } from '../i18n/day';
import { useLanguage, useStrings } from '../i18n/use-strings';
import type { VoiceNote } from '../lib/use-voice-note';
import { Icon } from './Icon';
import { SectionTitle } from './SectionTitle';
import { Text } from './Text';

interface NoteRowProps {
  voiceNote: VoiceNote;
  timeZone: string;
}

/** How the note is going, on the visit's page. A tap opens it. Hidden while there is none. */
export function NoteRow({ voiceNote: { step, open }, timeZone }: NoteRowProps) {
  const words = useStrings();
  const language = useLanguage();
  if (!step || step.name === 'record') return null;
  const label = {
    sending: words.sendingNote,
    writing: words.writingNote,
    check: words.checkYourNote,
    saved: words.savedForOffice,
    problem: words.noteNotFinished,
  }[step.name];
  const isBusy = step.name === 'sending' || step.name === 'writing';

  const savedAt = step.name === 'saved' ? new Date(step.at) : null;
  const isToday = savedAt && todayIn(timeZone, savedAt) === todayIn(timeZone, new Date());
  return (
    <>
      <SectionTitle>{words.yourNote}</SectionTitle>
      <Pressable role="button" aria-busy={isBusy} onPress={open} style={styles.row}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 18 }}>{label}</Text>
          {savedAt ? (
            <Text style={{ color: colors.soft, marginTop: 2 }}>
              {words.dayAndTime(
                isToday ? words.today : dayInWords(language, savedAt, timeZone),
                clockIn(timeZone, savedAt),
              )}
            </Text>
          ) : null}
        </View>
        {isBusy ? <ActivityIndicator color={colors.ink} /> : <Icon name="next" size={22} />}
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 },
});

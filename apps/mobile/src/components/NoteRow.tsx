import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { colors } from '@carevisit/shared';
import { useStrings } from '../i18n/use-strings';
import type { VoiceNote } from '../lib/use-voice-note';
import { Icon } from './Icon';
import { SectionTitle } from './SectionTitle';
import { Text } from './Text';

/** How the note is going, on the visit's page. A tap opens it. Hidden while there is none. */
export function NoteRow({ voiceNote: { step, open } }: { voiceNote: VoiceNote }) {
  const words = useStrings();
  if (!step || step.name === 'record') return null;
  const label = {
    sending: words.sendingNote,
    writing: words.writingNote,
    read: words.readNote,
    problem: words.noteNotFinished,
  }[step.name];
  const isBusy = step.name === 'sending' || step.name === 'writing';
  return (
    <>
      <SectionTitle>{words.yourNote}</SectionTitle>
      <Pressable role="button" aria-busy={isBusy} onPress={open} style={styles.row}>
        <Text style={{ flex: 1, fontSize: 18 }}>{label}</Text>
        {isBusy ? <ActivityIndicator color={colors.ink} /> : <Icon name="next" size={22} />}
      </Pressable>
    </>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 56 },
});

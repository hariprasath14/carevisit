import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, cutNote, type AppLanguage, type VisitNote } from '@carevisit/shared';
import { fontFor } from '../i18n/fonts';
import { useStrings } from '../i18n/use-strings';
import { Icon } from './Icon';
import { Text } from './Text';
import { TextLink } from './TextLink';

interface NoteTextProps {
  note: VisitNote;
  /** The places of the worries that are not highlighted, because they are not right. */
  leaveOut: number[];
}

/** The note in the caregiver's own language, with the worries highlighted. */
export function NoteText({ note: { language, localNote, concerns }, leaveOut }: NoteTextProps) {
  const font = fontFor(language);
  const worries = concerns.filter((_, i) => !leaveOut.includes(i)).map(({ noteText }) => noteText);
  return (
    <Text language={font} style={styles.note}>
      {cutNote(localNote ?? '', worries).map(({ text, isWorry }, i) => (
        <Text key={i} language={font} style={[styles.part, isWorry && styles.worry]}>
          {text}
        </Text>
      ))}
    </Text>
  );
}

interface NoteDetailsProps {
  note: VisitNote;
  /** Shows the English at once. */
  showsEnglish?: boolean;
  /** Leave out when the note can no longer be changed. */
  onChangeEnglish?: () => void;
}

/** The English for the office, and the exact words that were heard. Both open with a tap. */
export function NoteDetails({ note, showsEnglish = false, onChangeEnglish }: NoteDetailsProps) {
  const words = useStrings();
  const { englishNote, transcript, language } = note;
  return (
    <View style={{ marginTop: 20 }}>
      {englishNote && language !== 'en-US' ? (
        <More title={words.noteInEnglish} text={englishNote} font="en" startsOpen={showsEnglish}>
          {onChangeEnglish ? (
            <TextLink label={words.changeEnglish} onPress={onChangeEnglish} />
          ) : null}
        </More>
      ) : null}
      {transcript ? (
        <More title={words.whatYouSaid} text={transcript} font={fontFor(language)} />
      ) : null}
    </View>
  );
}

interface MoreProps {
  title: string;
  text: string;
  font: AppLanguage;
  startsOpen?: boolean;
  children?: ReactNode;
}

/** A line that opens to show more text. */
function More({ title, text, font, startsOpen = false, children }: MoreProps) {
  const [isOpen, setIsOpen] = useState(startsOpen);
  return (
    <View style={styles.more}>
      <Pressable
        role="button"
        aria-expanded={isOpen}
        onPress={() => {
          setIsOpen(!isOpen);
        }}
        style={styles.moreTitle}
      >
        <Text weight="semibold" style={{ flex: 1 }}>
          {title}
        </Text>
        <View style={isOpen && { transform: [{ rotate: '90deg' }] }}>
          <Icon name="next" size={20} />
        </View>
      </Pressable>
      {isOpen ? (
        <View style={{ paddingBottom: children ? 6 : 18 }}>
          <Text language={font} style={{ lineHeight: 25 }}>
            {text}
          </Text>
          {children}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 21, lineHeight: 33, marginTop: 14 },
  part: { fontSize: 21, paddingTop: 0 },
  worry: { backgroundColor: colors.worry },
  more: { borderTopWidth: 1, borderColor: colors.hair },
  moreTitle: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
});

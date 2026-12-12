import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, concernsText, cutNote, type AppLanguage, type VisitNote } from '@carevisit/shared';
import { fontFor } from '../i18n/fonts';
import { useStrings } from '../i18n/use-strings';
import { Icon } from './Icon';
import { Text } from './Text';
import { TextLink } from './TextLink';

/** The size of ordinary text. */
const BODY = 16;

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
      <Highlighted text={localNote ?? ''} worries={worries} font={font} size={21} />
    </Text>
  );
}

interface HighlightedProps {
  text: string;
  worries: (string | null)[];
  font: AppLanguage;
  size: number;
}

/** The parts of a text, with the worries marked. Goes inside a `Text`. */
const Highlighted = ({ text, worries, font, size }: HighlightedProps) =>
  cutNote(text, worries).map((part, i) => (
    <Text
      key={i}
      language={font}
      style={[{ fontSize: size, paddingTop: 0 }, part.isWorry && styles.worry]}
    >
      {part.text}
    </Text>
  ));

interface NoteDetailsProps {
  note: VisitNote;
  /** The places of the worries the office is not told about. */
  leaveOut: number[];
  /** Shows the English at once. */
  showsEnglish?: boolean;
  /** Leave out when the note can no longer be changed. */
  onChangeEnglish?: () => void;
}

/** The English for the office, and the exact words that were heard. Both open with a tap. */
export function NoteDetails({
  note,
  leaveOut,
  showsEnglish = false,
  onChangeEnglish,
}: NoteDetailsProps) {
  const words = useStrings();
  const { englishNote, transcript, language } = note;
  const told = note.concerns.filter((_, i) => !leaveOut.includes(i));
  return (
    <View style={{ marginTop: 20 }}>
      {englishNote && language !== 'en-US' ? (
        <More
          title={words.noteInEnglish}
          // The same title and highlight as on the office's page.
          heading={concernsText(told.map(({ summary }) => summary))}
          text={englishNote}
          worries={told.map(({ englishText }) => englishText)}
          font="en"
          startsOpen={showsEnglish}
        >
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
  heading?: string;
  text: string;
  worries?: (string | null)[];
  font: AppLanguage;
  startsOpen?: boolean;
  children?: ReactNode;
}

/** A line that opens to show more text. */
function More({
  title,
  heading,
  text,
  worries = [],
  font,
  startsOpen = false,
  children,
}: MoreProps) {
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
          {heading ? (
            <Text language={font} weight="semibold" style={{ marginBottom: 4 }}>
              {heading}
            </Text>
          ) : null}
          <Text language={font} style={{ lineHeight: 25 }}>
            <Highlighted text={text} worries={worries} font={font} size={BODY} />
          </Text>
          {children}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 21, lineHeight: 33, marginTop: 14 },
  worry: { backgroundColor: colors.worry },
  more: { borderTopWidth: 1, borderColor: colors.hair },
  moreTitle: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
});

import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { colors, type AppLanguage, type SpokenLanguage, type VisitNote } from '@carevisit/shared';
import { useStrings } from '../i18n/use-strings';
import { Icon } from './Icon';
import { Text } from './Text';

/** The font that has this language's letters. */
const fontFor = (language: SpokenLanguage): AppLanguage =>
  language === 'ta-IN' ? 'ta' : language === 'hi-IN' ? 'hi' : 'en';

interface Part {
  text: string;
  isWorry: boolean;
}

/** Cuts the note around the sentences that are a worry. */
function cut(note: string, worries: string[]): Part[] {
  const found = worries
    .map((text) => ({ text, at: note.indexOf(text) }))
    .filter(({ at }) => at >= 0)
    .sort((a, b) => a.at - b.at);
  const parts: Part[] = [];
  let end = 0;
  for (const { text, at } of found) {
    if (at < end) continue;
    if (at > end) parts.push({ text: note.slice(end, at), isWorry: false });
    parts.push({ text, isWorry: true });
    end = at + text.length;
  }
  if (end < note.length) parts.push({ text: note.slice(end), isWorry: false });
  return parts;
}

/** A note to read: the caregiver's own language first, then the English and the exact words. */
export function NoteText({ note }: { note: VisitNote }) {
  const words = useStrings();
  const font = fontFor(note.language);
  const { localNote, englishNote, transcript, concerns, confirmed } = note;
  const worries = concerns.flatMap(({ noteText }) => (noteText ? [noteText] : []));
  return (
    <>
      <Text language={font} style={styles.note}>
        {cut(localNote ?? '', worries).map(({ text, isWorry }, i) => (
          <Text key={i} language={font} style={[styles.part, isWorry && styles.worry]}>
            {text}
          </Text>
        ))}
      </Text>
      {confirmed ? null : <Text style={styles.draft}>{words.noteIsDraft}</Text>}
      <View style={{ height: 20 }} />
      {englishNote && note.language !== 'en-US' ? (
        <More title={words.noteInEnglish} text={englishNote} font="en" />
      ) : null}
      {transcript ? <More title={words.whatYouSaid} text={transcript} font={font} /> : null}
    </>
  );
}

/** A line that opens to show more text. */
function More({ title, text, font }: { title: string; text: string; font: AppLanguage }) {
  const [isOpen, setIsOpen] = useState(false);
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
        <Text language={font} style={{ lineHeight: 25, paddingBottom: 18 }}>
          {text}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  note: { fontSize: 21, lineHeight: 33, marginTop: 14 },
  part: { fontSize: 21, paddingTop: 0 },
  worry: { backgroundColor: '#ffd98a' },
  draft: { color: colors.soft, marginTop: 14, lineHeight: 24 },
  more: { borderTopWidth: 1, borderColor: colors.hair },
  moreTitle: { flexDirection: 'row', alignItems: 'center', gap: 12, minHeight: 56 },
});

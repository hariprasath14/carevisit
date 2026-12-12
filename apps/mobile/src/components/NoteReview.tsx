import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { colors, type VisitNote } from '@carevisit/shared';
import { fontFor, fonts } from '../i18n/fonts';
import { useStrings } from '../i18n/use-strings';
import type { NoteReview } from '../lib/use-note-review';
import { Button } from './Button';
import { NoteDetails, NoteText } from './NoteText';
import { SavedTick } from './SavedTick';
import { SheetTitle } from './SheetTitle';
import { Text } from './Text';
import { TextLink } from './TextLink';

/** How long "Note saved" stays before the panel closes. */
const SAVED_MS = 2000;

interface NoteReviewContentProps {
  note: VisitNote;
  review: NoteReview;
  /** Null after check-out, when nothing new can be recorded. */
  onRecordAgain: (() => void) | null;
}

/** The finished draft: check it, or change it. */
export function NoteReviewContent({ note, review, onRecordAgain }: NoteReviewContentProps) {
  const words = useStrings();
  if (review.mode === 'check') {
    return (
      <>
        <SheetTitle>{words.isItRight}</SheetTitle>
        <NoteText note={note} leaveOut={review.leaveOut} />
        <Worries note={note} review={review} />
        <NoteDetails
          note={note}
          leaveOut={review.leaveOut}
          showsEnglish={review.showsEnglish}
          onChangeEnglish={() => {
            review.startChange('english');
          }}
        />
      </>
    );
  }

  const isEnglish = review.mode === 'english';
  const title = isEnglish ? words.changeEnglish : words.changeYourNote;
  const font = isEnglish ? 'en' : fontFor(note.language);
  return (
    <>
      <SheetTitle>{title}</SheetTitle>
      <Text style={styles.soft}>{isEnglish ? words.onlyEnglish : words.englishWillMatch}</Text>
      <TextInput
        accessibilityLabel={title}
        value={review.text}
        onChangeText={review.setText}
        editable={!review.isBusy}
        multiline
        // The panel scrolls, so the box grows with the note.
        scrollEnabled={false}
        maxLength={4000}
        textAlignVertical="top"
        style={[styles.box, { fontFamily: fonts[font].regular }]}
      />
      {!isEnglish && onRecordAgain ? (
        <TextLink label={words.recordAgain} onPress={onRecordAgain} />
      ) : null}
    </>
  );
}

/** What the office will be told about. The caregiver can take off what is not right. */
function Worries({ note, review }: { note: VisitNote; review: NoteReview }) {
  const words = useStrings();
  if (note.concerns.length === 0) return null;
  return (
    <View style={{ marginTop: 22 }}>
      <Text style={styles.soft}>{words.officeWillKnow}</Text>
      {note.concerns.map(({ type, quote }, i) => {
        const isOff = review.leaveOut.includes(i);
        const name = words.concerns[type];
        const action = isOff ? words.undo : words.notRight;
        return (
          <View key={i} style={styles.worry}>
            <View accessibilityLiveRegion="polite" style={{ flex: 1 }}>
              <Text
                weight={isOff ? 'regular' : 'semibold'}
                style={{ fontSize: 17, color: isOff ? colors.soft : colors.ink }}
              >
                {isOff ? words.willNotBeSent(name) : name}
              </Text>
              {/* "Something else" alone does not say what it is. */}
              {type === 'other' ? (
                <Text language={fontFor(note.language)} style={{ color: colors.soft }}>
                  {quote}
                </Text>
              ) : null}
            </View>
            <Pressable
              role="button"
              accessibilityLabel={`${action}, ${name}`}
              disabled={review.isBusy}
              onPress={() => {
                review.toggle(i);
              }}
              style={styles.action}
            >
              <Text weight="medium" style={{ textDecorationLine: 'underline' }}>
                {action}
              </Text>
            </Pressable>
          </View>
        );
      })}
    </View>
  );
}

/** The buttons below the draft, with what went wrong above them. */
export function NoteReviewButtons({ review }: { review: NoteReview }) {
  const words = useStrings();
  const { mode, isBusy, problem } = review;
  return (
    <>
      {problem ? (
        <Text weight="medium" accessibilityRole="alert" style={styles.problem}>
          {words.noteNotSaved[problem]}
        </Text>
      ) : null}
      {mode === 'check' ? (
        <>
          <Button label={words.saveNote} busy={isBusy} onPress={review.save} />
          <Button
            quiet
            label={words.changeIt}
            disabled={isBusy}
            onPress={() => {
              review.startChange('words');
            }}
          />
        </>
      ) : (
        <>
          <Button
            label={words.doneChanging}
            busy={isBusy}
            disabled={!review.text.trim()}
            onPress={review.sendChange}
          />
          <Button quiet label={words.cancel} disabled={isBusy} onPress={review.cancelChange} />
        </>
      )}
    </>
  );
}

/** Says that the note is saved, then closes the panel. */
export function NoteSaved({ onDone }: { onDone: () => void }) {
  const words = useStrings();
  // The page draws itself again in the meantime. That must not start the wait again.
  const [done] = useState(() => onDone);
  useEffect(() => {
    const timer = setTimeout(done, SAVED_MS);
    return () => {
      clearTimeout(timer);
    };
  }, [done]);
  return (
    <View accessibilityLiveRegion="polite" style={styles.saved}>
      <SavedTick />
      <SheetTitle>{words.noteSaved}</SheetTitle>
    </View>
  );
}

const styles = StyleSheet.create({
  soft: { color: colors.soft, marginTop: 6, lineHeight: 24 },
  box: {
    minHeight: 220,
    marginTop: 16,
    marginBottom: 8,
    borderWidth: 1.5,
    borderRadius: 16,
    borderColor: colors.ink,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 18,
    lineHeight: 29,
    color: colors.ink,
    // The edge of the box is dark already.
    outlineWidth: 0,
  },
  worry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    minHeight: 56,
    paddingVertical: 4,
  },
  action: { minHeight: 48, justifyContent: 'center' },
  problem: { color: colors.alert, marginBottom: 10, lineHeight: 23 },
  saved: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 72 },
});

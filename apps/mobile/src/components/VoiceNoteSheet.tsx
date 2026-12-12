import { Linking, Platform, Pressable, StyleSheet, View } from 'react-native';
import { colors, type VisitDetail } from '@carevisit/shared';
import { useLanguage, useStrings } from '../i18n/use-strings';
import { useSessionState } from '../lib/session';
import { useRecorder, type RecorderState } from '../lib/use-recorder';
import type { VoiceNote, VoiceNoteProblem, VoiceNoteStep } from '../lib/use-voice-note';
import { firstName } from '../lib/visits';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { NoteText } from './NoteText';
import { Recorder } from './Recorder';
import { Text } from './Text';

const nothing = () => undefined;

/** What went wrong: with the note itself, or with the microphone while recording. */
function problemIn(step: VoiceNoteStep, recorder: RecorderState): VoiceNoteProblem | null {
  if (step.name === 'problem') return step.problem;
  if (step.name !== 'record') return null;
  if (recorder === 'denied') return 'denied';
  return recorder === 'failed' ? 'recorder' : null;
}

/** The panel for a voice note: recording it, waiting for it, and reading the draft. */
export function VoiceNoteSheet({ visit, voiceNote }: { visit: VisitDetail; voiceNote: VoiceNote }) {
  const words = useStrings();
  const language = useSessionState().session?.user.caregiver?.spokenLanguage ?? 'en-US';
  const recorder = useRecorder(voiceNote.send);
  const step = voiceNote.step ?? { name: 'record' };
  const problem = problemIn(step, recorder.state);
  // After check-out nothing new can be recorded.
  const recordAgain = visit.checkedOutAt === null ? voiceNote.recordAgain : null;

  if (problem) {
    return (
      <BottomSheet
        onClose={voiceNote.close}
        footer={
          <ProblemButtons
            problem={problem}
            onStart={recorder.start}
            onRetry={voiceNote.retry}
            onRecordAgain={recordAgain}
            onClose={voiceNote.close}
          />
        }
      >
        <View accessibilityRole="alert">
          <Title>{words.noteProblems[problem].title}</Title>
          <Text style={{ color: colors.soft, marginTop: 6, lineHeight: 24 }}>
            {words.noteProblems[problem].more}
          </Text>
        </View>
      </BottomSheet>
    );
  }

  if (step.name === 'read') {
    return (
      <BottomSheet
        onClose={voiceNote.close}
        footer={
          <>
            <Button label={words.close} onPress={voiceNote.close} />
            {recordAgain ? <Button quiet label={words.recordAgain} onPress={recordAgain} /> : null}
          </>
        }
      >
        <Title>{words.yourNote}</Title>
        <NoteText note={step.note} />
      </BottomSheet>
    );
  }

  const isOn = recorder.state === 'recording' || recorder.state === 'starting';
  return (
    <BottomSheet
      brand
      // A tap beside the panel must not throw away what was just said. Cancel does that.
      onClose={isOn ? nothing : voiceNote.close}
      footer={
        <View style={styles.cancel}>
          {recorder.state === 'recording' ? (
            <Pressable role="button" onPress={recorder.cancel} style={styles.cancelButton}>
              <Text weight="semibold" style={{ color: colors.white }}>
                {words.cancel}
              </Text>
            </Pressable>
          ) : null}
        </View>
      }
    >
      <Recorder
        clientName={firstName(visit.client.name)}
        language={language}
        state={recorder.state}
        seconds={recorder.seconds}
        level={recorder.level}
        busy={
          step.name === 'sending'
            ? words.sendingNote
            : step.name === 'writing'
              ? words.writingNote
              : null
        }
        onStart={recorder.start}
        onFinish={recorder.finish}
      />
    </BottomSheet>
  );
}

interface ProblemButtonsProps {
  problem: VoiceNoteProblem;
  onStart: () => void;
  onRetry: () => void;
  onRecordAgain: (() => void) | null;
  onClose: () => void;
}

/** What helps depends on what went wrong. */
function ProblemButtons({
  problem,
  onStart,
  onRetry,
  onRecordAgain,
  onClose,
}: ProblemButtonsProps) {
  const words = useStrings();
  switch (problem) {
    case 'denied':
      return (
        <>
          <Button label={words.tryAgain} onPress={onStart} />
          {Platform.OS === 'web' ? null : (
            <Button
              quiet
              label={words.openSettings}
              onPress={() => {
                void Linking.openSettings();
              }}
            />
          )}
        </>
      );
    case 'recorder':
      return <Button label={words.tryAgain} onPress={onStart} />;
    case 'too_many':
      return <Button label={words.close} onPress={onClose} />;
    case 'no_speech':
      return onRecordAgain ? (
        <Button label={words.recordAgain} onPress={onRecordAgain} />
      ) : (
        <Button label={words.close} onPress={onClose} />
      );
    default:
      return (
        <>
          <Button label={words.tryAgain} onPress={onRetry} />
          {onRecordAgain ? (
            <Button quiet label={words.recordAgain} onPress={onRecordAgain} />
          ) : null}
        </>
      );
  }
}

function Title({ children }: { children: string }) {
  // Tamil and Hindi need more room for the same words.
  const size = useLanguage() === 'en' ? 26 : 22;
  return (
    <Text
      weight="semibold"
      accessibilityRole="header"
      style={{ fontSize: size, lineHeight: size * 1.35 }}
    >
      {children}
    </Text>
  );
}

const styles = StyleSheet.create({
  // Always there, so the panel does not jump when the button appears.
  cancel: { height: 48 },
  cancelButton: { minHeight: 48, alignItems: 'center', justifyContent: 'center' },
});

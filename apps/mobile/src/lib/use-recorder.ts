import {
  AudioQuality,
  IOSOutputFormat,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from 'expo-audio';
import { useEffect, useEffectEvent, useRef, useState } from 'react';
import { MAX_NOTE_SECONDS } from '@carevisit/shared';
import { deleteRecording } from './read-recording';

/** Clear speech in a small file: about half a megabyte for a minute. */
const speech: RecordingOptions = {
  extension: '.m4a',
  sampleRate: 44_100,
  numberOfChannels: 1,
  bitRate: 64_000,
  isMeteringEnabled: true,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { outputFormat: IOSOutputFormat.MPEG4AAC, audioQuality: AudioQuality.HIGH },
  web: { mimeType: 'audio/webm', bitsPerSecond: 64_000 },
};

const LIMIT_MS = MAX_NOTE_SECONDS * 1000;
/** Anything shorter is a tap by mistake. */
const TOO_SHORT_MS = 1000;
const QUIET_DB = -50;

export type RecorderState = 'ready' | 'starting' | 'recording' | 'denied' | 'failed';

/** Records one note. `onFinish` gets the file when the caregiver stops or the minute is over. */
export function useRecorder(onFinish: (uri: string) => void) {
  const recorder = useAudioRecorder(speech);
  const { durationMillis, isRecording, metering } = useAudioRecorderState(recorder, 100);
  const [state, setState] = useState<RecorderState>('ready');
  /** True from the first sound until the recording has been stopped, so it is stopped only once. */
  const isOn = useRef(false);
  const startedAt = useRef(0);
  const wasRunning = useRef(false);

  const start = async () => {
    if (state === 'starting' || state === 'recording') return;
    setState('starting');
    try {
      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) {
        setState('denied');
        return;
      }
      await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
      await recorder.prepareToRecordAsync();
      recorder.record();
      isOn.current = true;
      wasRunning.current = false;
      startedAt.current = Date.now();
      setState('recording');
    } catch {
      setState('failed');
    }
  };

  /** Stops, and returns the file if there is something in it. */
  const stop = async (): Promise<string | null> => {
    isOn.current = false;
    const length = Date.now() - startedAt.current;
    try {
      // Also when a phone call has paused it, or the file cannot be played.
      await recorder.stop();
    } catch {
      // It had already stopped by itself. What was said until then is kept.
    }
    await setAudioModeAsync({ allowsRecording: false });
    const { uri } = recorder;
    if (uri && length < TOO_SHORT_MS) {
      deleteRecording(uri);
      return null;
    }
    return uri;
  };

  const finish = async () => {
    if (!isOn.current) return;
    try {
      const uri = await stop();
      setState('ready');
      if (uri) onFinish(uri);
    } catch {
      setState('failed');
    }
  };

  const cancel = async () => {
    if (!isOn.current) return;
    try {
      const uri = await stop();
      if (uri) deleteRecording(uri);
      setState('ready');
    } catch {
      setState('failed');
    }
  };

  const finishByItself = useEffectEvent(() => {
    void finish();
  });
  useEffect(() => {
    if (isRecording) wasRunning.current = true;
    if (durationMillis >= LIMIT_MS || (wasRunning.current && !isRecording)) finishByItself();
  }, [durationMillis, isRecording]);

  return {
    state,
    start: () => void start(),
    finish: () => void finish(),
    cancel: () => void cancel(),
    seconds:
      state === 'recording' ? Math.min(Math.floor(durationMillis / 1000), MAX_NOTE_SECONDS) : 0,
    /** How loud it is now, from 0 to 1. */
    level:
      state === 'recording' && metering !== undefined
        ? Math.min(1, Math.max(0, 1 - metering / QUIET_DB))
        : 0,
  };
}

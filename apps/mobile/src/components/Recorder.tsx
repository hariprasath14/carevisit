import { useEffect, useRef, useState } from 'react';
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  View,
} from 'react-native';
import { colors, type SpokenLanguage } from '@carevisit/shared';
import { useLanguage, useStrings } from '../i18n/use-strings';
import type { RecorderState } from '../lib/use-recorder';
import { Icon } from './Icon';
import { Text } from './Text';

interface RecorderProps {
  clientName: string;
  language: SpokenLanguage;
  state: RecorderState;
  seconds: number;
  /** How loud it is now, from 0 to 1. */
  level: number;
  /** Shown instead of the button once the recording is on its way. */
  busy: string | null;
  onStart: () => void;
  onFinish: () => void;
}

/** A longer press is "hold to talk": letting go finishes it. */
const HOLD_MS = 700;

/** The recorder: what to talk about, the sound as bars, the time, and one button. */
export function Recorder({
  clientName,
  language,
  state,
  seconds,
  level,
  busy,
  onStart,
  onFinish,
}: RecorderProps) {
  const words = useStrings();
  const size = useLanguage() === 'en' ? 30 : 25;
  const isOn = state === 'recording';
  /** When the press that started this recording began. */
  const startPress = useRef<number | null>(null);

  return (
    <View style={styles.page}>
      <Text
        weight="semibold"
        accessibilityRole="header"
        style={[styles.center, { fontSize: size, lineHeight: size * 1.3 }]}
      >
        {words.howWas(clientName)}
      </Text>
      <Text style={[styles.center, { fontSize: 17, lineHeight: 25, marginTop: 10 }]}>
        {words.howWasMore}
      </Text>
      <Bars level={level} isOn={isOn} />
      <Text
        weight="semibold"
        accessibilityLiveRegion={isOn ? 'none' : 'polite'}
        style={[styles.center, styles.time]}
      >
        {busy ?? (isOn ? clock(seconds) : words.speakIn[language])}
      </Text>
      <View style={styles.button}>
        {busy ? (
          <ActivityIndicator size="large" color={colors.white} />
        ) : (
          <Pressable
            role="button"
            accessibilityLabel={isOn ? words.tapToFinish : words.tapToStart}
            onPressIn={() => {
              startPress.current = isOn ? null : Date.now();
              if (!isOn) onStart();
            }}
            onPressOut={() => {
              const held = startPress.current === null ? 0 : Date.now() - startPress.current;
              if (held > HOLD_MS) onFinish();
            }}
            onPress={() => {
              // A finger has already started it. A screen reader sends only this event.
              const hasStarted = startPress.current !== null;
              startPress.current = null;
              if (hasStarted) return;
              if (isOn) onFinish();
              else onStart();
            }}
            style={({ pressed }) => [
              styles.mic,
              (pressed || state === 'starting') && { opacity: 0.8 },
            ]}
          >
            {isOn ? (
              <View style={styles.stop} />
            ) : (
              <Icon name="mic" size={40} color={colors.brand} />
            )}
          </Pressable>
        )}
      </View>
      <Text weight="medium" style={[styles.center, styles.hint]}>
        {busy ? ' ' : isOn ? words.tapToFinish : words.tapToStart}
      </Text>
    </View>
  );
}

const clock = (seconds: number): string =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;

const FLAT = 0.07;
/** How tall each bar gets when it is loud, from 0 to 1. */
const bars = Array.from(
  { length: 25 },
  (_, i) => 0.25 + 0.7 * Math.abs(Math.sin(i * 1.7) * Math.cos(i * 0.45)),
);

/** Follows the real loudness, so the caregiver can see that they are heard. */
function Bars({ level, isOn }: { level: number; isOn: boolean }) {
  const [loud] = useState(() => new Animated.Value(0));
  const [isCalm, setIsCalm] = useState(false);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setIsCalm);
  }, []);

  // With reduced motion the bars stand still: up while recording, flat when not.
  const target = isCalm ? Number(isOn) : level;
  useEffect(() => {
    Animated.timing(loud, {
      toValue: target,
      duration: isCalm ? 0 : 120,
      useNativeDriver: Platform.OS !== 'web',
    }).start();
  }, [loud, target, isCalm]);

  return (
    <View aria-hidden style={styles.bars}>
      {bars.map((tall, i) => {
        const scaleY = loud.interpolate({ inputRange: [0, 1], outputRange: [FLAT, tall] });
        return <Animated.View key={i} style={[styles.bar, { transform: [{ scaleY }] }]} />;
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  page: { paddingTop: 10, alignItems: 'center' },
  center: { textAlign: 'center', color: colors.white },
  bars: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    height: 120,
    marginTop: 30,
  },
  bar: { width: 6, height: 104, borderRadius: 6, backgroundColor: colors.white },
  time: { fontSize: 20, lineHeight: 30, marginTop: 6, fontVariant: ['tabular-nums'] },
  button: { height: 92, marginTop: 26, alignItems: 'center', justifyContent: 'center' },
  mic: {
    width: 92,
    height: 92,
    borderRadius: 46,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.white,
  },
  stop: { width: 32, height: 32, borderRadius: 7, backgroundColor: colors.brand },
  hint: { marginTop: 18, lineHeight: 24 },
});

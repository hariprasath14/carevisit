import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { colors } from '@carevisit/shared';
import { Text } from './Text';

interface ButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Shows a turning circle and stops more taps. */
  busy?: boolean;
  /** The second choice: only words, with no colour behind them. */
  quiet?: boolean;
}

/** The one main button on a screen, or with `quiet` the second choice below it. */
export function Button({
  label,
  onPress,
  disabled = false,
  busy = false,
  quiet = false,
}: ButtonProps) {
  const off = disabled || busy;
  const color = off ? colors.soft : quiet ? colors.ink : colors.white;
  return (
    <Pressable
      role="button"
      aria-disabled={off}
      aria-busy={busy}
      disabled={off}
      onPress={onPress}
      style={[
        styles.button,
        quiet ? styles.quiet : { backgroundColor: off ? '#e4e4ea' : colors.brand },
      ]}
    >
      {busy ? <ActivityIndicator color={colors.soft} /> : null}
      <Text weight="semibold" style={{ fontSize: quiet ? 16 : 18, textAlign: 'center', color }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: 58,
    flexDirection: 'row',
    gap: 10,
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quiet: { minHeight: 48 },
});

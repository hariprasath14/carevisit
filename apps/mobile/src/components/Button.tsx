import { ActivityIndicator, Pressable, StyleSheet } from 'react-native';
import { colors } from '@carevisit/shared';
import { Text } from './Text';

interface ButtonProps {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Shows a turning circle and stops more taps. */
  busy?: boolean;
}

/** The one main button on a screen. */
export function Button({ label, onPress, disabled = false, busy = false }: ButtonProps) {
  const off = disabled || busy;
  return (
    <Pressable
      role="button"
      aria-disabled={off}
      aria-busy={busy}
      disabled={off}
      onPress={onPress}
      style={[styles.button, { backgroundColor: off ? '#e4e4ea' : colors.brand }]}
    >
      {busy ? <ActivityIndicator color={colors.soft} /> : null}
      <Text
        weight="semibold"
        style={{ fontSize: 18, textAlign: 'center', color: off ? colors.soft : colors.white }}
      >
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
});

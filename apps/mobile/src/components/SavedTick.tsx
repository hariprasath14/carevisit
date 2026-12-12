import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet } from 'react-native';
import { colors } from '@carevisit/shared';
import { Icon } from './Icon';

/** The tick of a saved check-in or check-out. It grows into place once. */
export function SavedTick() {
  const [size] = useState(() => new Animated.Value(0));

  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then((calm) => {
      Animated.timing(size, {
        toValue: 1,
        duration: calm ? 0 : 260,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    });
  }, [size]);

  const scale = size.interpolate({ inputRange: [0, 1], outputRange: [0.7, 1] });
  return (
    <Animated.View aria-hidden style={[styles.circle, { opacity: size, transform: [{ scale }] }]}>
      <Icon name="check" size={26} strokeWidth={2.8} color={colors.brand} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.brandFill,
  },
});

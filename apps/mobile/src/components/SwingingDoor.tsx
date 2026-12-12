import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Shape } from '@carevisit/shared';

interface SwingingDoorProps {
  open: boolean;
  shapes: Shape[];
  /** Where the door is in the drawing's own units. */
  door: { left: number; top: number; width: number; height: number };
  /** The top left corner of the visible part of the drawing. */
  origin: { x: number; y: number };
  /** Screen points for each unit of the drawing. */
  scale: number;
}

/** A front door laid over its picture. It turns on its left edge when `open` changes. */
export function SwingingDoor({ open, shapes, door, origin, scale }: SwingingDoorProps) {
  const [swing] = useState(() => new Animated.Value(open ? 1 : 0));
  const shown = useRef(open);

  useEffect(() => {
    if (shown.current === open) return;
    shown.current = open;
    void AccessibilityInfo.isReduceMotionEnabled().then((calm) => {
      Animated.timing(swing, {
        toValue: open ? 1 : 0,
        duration: calm ? 0 : 900,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    });
  }, [open, swing]);

  return (
    <Animated.View
      style={[
        styles.door,
        {
          left: (door.left - origin.x) * scale,
          top: (door.top - origin.y) * scale,
          width: door.width * scale,
          height: door.height * scale,
          transform: [
            { perspective: 900 },
            {
              rotateY: swing.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '-76deg'] }),
            },
          ],
        },
      ]}
    >
      <Svg
        width="100%"
        height="100%"
        viewBox={`${door.left} ${door.top} ${door.width} ${door.height}`}
      >
        {shapes.map((shape, i) => (
          <Path key={i} {...shape} fill={shape.fill ?? 'none'} />
        ))}
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  door: { position: 'absolute', transformOrigin: 'left center' },
});

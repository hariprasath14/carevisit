import { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, Platform, StyleSheet, View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import {
  houseDoor,
  houseDoorShapes,
  houseGradients,
  houseShapes,
  isHouseGradient,
  type HouseShape,
} from '@carevisit/shared';

/** The part of the picture around the front door, in the drawing's own units. */
const LEFT = 150;
const WIDTH = 500;
const BOTTOM = 796;
const HEIGHT = 400;

const draw = ({ fill, ...shape }: HouseShape, i: number) => (
  <Path
    key={i}
    {...shape}
    fill={fill === undefined ? 'none' : isHouseGradient(fill) ? `url(#house-${fill})` : fill}
  />
);

interface HouseProps {
  /** Opens the front door. */
  open: boolean;
  width: number;
  /** Extra height at the top, so the porch roof sits behind the phone's status bar. */
  topInset: number;
}

/** The house on the sign-in page. */
export function House({ open, width, topInset }: HouseProps) {
  const [swing] = useState(() => new Animated.Value(0));
  const scale = width / WIDTH;
  const height = HEIGHT * scale + topInset;
  const top = BOTTOM - height / scale;

  useEffect(() => {
    let stopped = false;
    void AccessibilityInfo.isReduceMotionEnabled().then((calm) => {
      if (stopped) return;
      Animated.timing(swing, {
        toValue: open ? 1 : 0,
        duration: calm ? 0 : 900,
        easing: Easing.inOut(Easing.cubic),
        useNativeDriver: Platform.OS !== 'web',
      }).start();
    });
    return () => {
      stopped = true;
    };
  }, [open, swing]);

  return (
    <View aria-hidden style={{ width, height, overflow: 'hidden' }}>
      <Svg width={width} height={height} viewBox={`${LEFT} ${top} ${WIDTH} ${height / scale}`}>
        <Defs>
          {Object.entries(houseGradients).map(([name, { from, to, x2, y2 }]) => (
            <LinearGradient key={name} id={`house-${name}`} x1="0" y1="0" x2={x2} y2={y2}>
              <Stop offset="0" stopColor={from} />
              <Stop offset="1" stopColor={to} />
            </LinearGradient>
          ))}
        </Defs>
        {houseShapes.map(draw)}
      </Svg>
      <Animated.View
        style={[
          styles.door,
          {
            left: (houseDoor.left - LEFT) * scale,
            top: (houseDoor.top - top) * scale,
            width: houseDoor.width * scale,
            height: houseDoor.height * scale,
            transform: [
              { perspective: 900 },
              {
                rotateY: swing.interpolate({
                  inputRange: [0, 1],
                  outputRange: ['0deg', '-76deg'],
                }),
              },
            ],
          },
        ]}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox={`${houseDoor.left} ${houseDoor.top} ${houseDoor.width} ${houseDoor.height}`}
        >
          {houseDoorShapes.map(draw)}
        </Svg>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  // The hinge is on the left.
  door: { position: 'absolute', transformOrigin: 'left center' },
});

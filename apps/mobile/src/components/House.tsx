import { View } from 'react-native';
import Svg, { Defs, LinearGradient, Path, Stop } from 'react-native-svg';
import {
  houseDoor,
  houseDoorShapes,
  houseGradients,
  houseShapes,
  isHouseGradient,
} from '@carevisit/shared';
import { SwingingDoor } from './SwingingDoor';

/** The part of the picture around the front door, in the drawing's own units. */
const LEFT = 150;
const WIDTH = 500;
const BOTTOM = 796;
const HEIGHT = 400;

interface HouseProps {
  /** Opens the front door. */
  open: boolean;
  width: number;
  /** Extra height at the top, so the porch roof sits behind the phone's status bar. */
  topInset: number;
}

/** The house on the sign-in page. */
export function House({ open, width, topInset }: HouseProps) {
  const scale = width / WIDTH;
  const height = HEIGHT * scale + topInset;
  const top = BOTTOM - height / scale;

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
        {houseShapes.map(({ fill = 'none', ...shape }, i) => (
          <Path key={i} {...shape} fill={isHouseGradient(fill) ? `url(#house-${fill})` : fill} />
        ))}
      </Svg>
      <SwingingDoor
        open={open}
        shapes={houseDoorShapes}
        door={houseDoor}
        origin={{ x: LEFT, y: top }}
        scale={scale}
      />
    </View>
  );
}

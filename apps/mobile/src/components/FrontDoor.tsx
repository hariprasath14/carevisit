import { useMemo } from 'react';
import { View } from 'react-native';
import Svg, { Path, Text as SvgText } from 'react-native-svg';
import {
  colors,
  doorPaletteFor,
  doorSceneShapes,
  houseNumber,
  sceneDoor,
  sceneDoorShapes,
} from '@carevisit/shared';
import { fonts } from '../i18n/fonts';
import { SwingingDoor } from './SwingingDoor';

/** The part of the drawing that must stay in view: the whole picture, or just the door. */
const views = {
  whole: { x: 0, y: 20, width: 390, height: 392 },
  door: { x: 100, y: 66, width: 190, height: 240 },
} as const;

interface FrontDoorProps {
  client: { id: string; address: string };
  width: number;
  height: number;
  view?: keyof typeof views;
  open?: boolean;
}

/** One client's front door. It fills the space and crops what does not fit. */
export function FrontDoor({ client, width, height, view = 'whole', open = false }: FrontDoorProps) {
  const { scene, door } = useMemo(() => {
    const palette = doorPaletteFor(client.id);
    return { scene: doorSceneShapes(palette), door: sceneDoorShapes(palette) };
  }, [client.id]);
  const box = views[view];
  const scale = Math.max(width / box.width, height / box.height);
  const origin = {
    x: box.x + (box.width - width / scale) / 2,
    y: box.y + (box.height - height / scale) / 2,
  };

  return (
    <View aria-hidden style={{ width, height, overflow: 'hidden' }}>
      <Svg
        width={width}
        height={height}
        viewBox={`${origin.x} ${origin.y} ${width / scale} ${height / scale}`}
      >
        {scene.map((shape, i) => (
          <Path key={i} {...shape} fill={shape.fill ?? 'none'} />
        ))}
        <SvgText
          x={338}
          y={226}
          textAnchor="middle"
          fontFamily={fonts.en.semibold}
          fontSize={32}
          fill={colors.ink}
        >
          {houseNumber(client.address)}
        </SvgText>
      </Svg>
      <SwingingDoor open={open} shapes={door} door={sceneDoor} origin={origin} scale={scale} />
    </View>
  );
}

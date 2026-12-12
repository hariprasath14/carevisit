import { Image, Linking, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';
import { colors, doorPaletteFor, fitMap, type LatLng, type VisitDetail } from '@carevisit/shared';
import { GUTTER, useColumnWidth } from '../lib/layout';
import { useMapTiles } from '../lib/map-tiles';
import { AerialView } from './AerialView';
import { Text } from './Text';

interface AreaMapProps {
  client: VisitDetail['client'];
  /** Where the phone is. Null while that is not known. */
  here: LatLng | null;
  height: number;
}

/** A real map with the client's door, the area where a check-in counts, and the caregiver. */
export function AreaMap({ client, here, height }: AreaMapProps) {
  // As wide as the panel it is in.
  const width = useColumnWidth() - 2 * GUTTER;
  const map = fitMap({ home: client, here, radiusM: client.fenceRadiusM, width, height });
  const { pictures, failed } = useMapTiles(map.tiles);
  // Without internet the drawing still says what matters.
  if (failed) {
    const far = map.here && Math.hypot(map.here.x - map.home.x, map.here.y - map.home.y);
    return (
      <AerialView
        clientId={client.id}
        caregiver={far === null ? null : far > map.radius ? 'far' : 'near'}
        height={height}
      />
    );
  }
  return (
    <View style={[styles.map, { height }]}>
      <View aria-hidden style={StyleSheet.absoluteFill}>
        {map.tiles.map(({ key, left, top, width, height }, index) => (
          <Image
            key={key}
            source={{ uri: pictures[index] }}
            fadeDuration={0}
            // One pixel of overlap hides the lines between tiles.
            style={{ position: 'absolute', left, top, width: width + 1, height: height + 1 }}
          />
        ))}
        <View style={[StyleSheet.absoluteFill, styles.veil]} />
      </View>
      <Svg aria-hidden width={width} height={height} style={StyleSheet.absoluteFill}>
        <Circle
          cx={map.home.x}
          cy={map.home.y}
          r={map.radius}
          fill={colors.ink}
          fillOpacity={0.1}
          stroke={colors.ink}
          strokeWidth={1.5}
        />
        <G transform={`translate(${map.home.x} ${map.home.y})`}>
          <Circle r={17} fill={colors.white} stroke={colors.ink} strokeWidth={1.5} />
          <Path d="M-6 9V-3a6 6 0 0 1 12 0V9z" fill={doorPaletteFor(client.id).door} />
          <Circle cx={3} cy={2} r={1.2} fill={colors.white} />
        </G>
        {map.here ? (
          <G transform={`translate(${map.here.x} ${map.here.y})`}>
            <Circle r={20} fill={colors.brand} opacity={0.22} />
            <Circle r={12} fill={colors.white} />
            <Circle r={8.5} fill={colors.brand} />
          </G>
        ) : null}
      </Svg>
      <Pressable
        role="link"
        hitSlop={12}
        onPress={() => {
          void Linking.openURL('https://www.openstreetmap.org/copyright');
        }}
        style={styles.credit}
      >
        <Text language="en" style={{ fontSize: 11, lineHeight: 15 }}>
          © OpenStreetMap contributors
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  map: { borderRadius: 24, overflow: 'hidden', backgroundColor: colors.fill },
  // A little lighter, so the door and the dot stand out.
  veil: { backgroundColor: 'rgba(255, 255, 255, 0.15)' },
  credit: {
    position: 'absolute',
    right: 0,
    bottom: 0,
    paddingLeft: 8,
    paddingRight: 14,
    paddingVertical: 3,
    borderTopLeftRadius: 8,
    backgroundColor: 'rgba(255, 255, 255, 0.88)',
  },
});

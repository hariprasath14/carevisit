import { View } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { colors, doorPaletteFor } from '@carevisit/shared';

interface AerialViewProps {
  clientId: string;
  /** Where to draw the caregiver. Null while that is not known. */
  caregiver: 'near' | 'far' | null;
  height?: number;
}

/** The house from above, with the area where a check-in counts. A drawing, not a map. */
export function AerialView({ clientId, caregiver, height = 210 }: AerialViewProps) {
  const { wall, shade, door } = doorPaletteFor(clientId);
  const far = caregiver === 'far';
  const houseX = far ? 118 : 173;
  const trees = [
    { x: far ? 40 : 78, y: 62, r: 20 },
    { x: far ? 206 : 268, y: 176, r: 24 },
    { x: far ? 222 : 30, y: far ? 40 : 190, r: 17 },
  ];

  return (
    <View aria-hidden style={{ height, borderRadius: 24, overflow: 'hidden' }}>
      <Svg width="100%" height="100%" viewBox="0 0 346 230" preserveAspectRatio="xMidYMid slice">
        <Rect x={-200} width={746} height={230} fill="#dfeadb" />
        <Circle cx={houseX} cy={122} r={86} fill={colors.white} opacity={0.6} />
        <G transform={`translate(${houseX} 122)`}>
          <Path d="M-12 24h24v62h-24z" fill="#e9dccd" />
          <Path d="M-40-30h86v62h-86z" fill={colors.ink} opacity={0.14} />
          <Path d="M-46-36h86v31h-86z" fill={wall} />
          <Path d="M-46-5h86v31h-86z" fill={shade} />
          <Path d="M14-28h12v14H14z" fill={door} />
        </G>
        {trees.map(({ x, y, r }) => (
          <G key={x}>
            <Circle cx={x} cy={y} r={r} fill="#7fb08a" />
            <Circle cx={x + 5} cy={y + 5} r={r * 0.6} fill="#68997a" />
          </G>
        ))}
        {caregiver ? (
          <G transform={far ? 'translate(298 70)' : 'translate(205 172)'}>
            <Circle r={22} fill={colors.brand} opacity={0.2} />
            <Circle r={13} fill={colors.white} />
            <Circle r={9} fill={colors.brand} />
          </G>
        ) : null}
      </Svg>
    </View>
  );
}

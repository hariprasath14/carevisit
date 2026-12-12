import type { ColorValue } from 'react-native';
import Svg, { Path } from 'react-native-svg';

const paths = {
  today: 'M6 21V8a6 6 0 0 1 12 0v13M3.5 21h17M14.5 13.5v1',
  schedule: 'M4 6.5h16v13H4zM4 11h16M8.5 4v4M15.5 4v4',
  you: 'M8 8.5a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4.5 20.5c1-4 4-6 7.5-6s6.5 2 7.5 6',
} as const;

export function TabIcon({ name, color }: { name: keyof typeof paths; color: ColorValue }) {
  return (
    <Svg width={25} height={25} viewBox="0 0 24 24" fill="none">
      <Path
        d={paths[name]}
        stroke={color}
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

import type { ColorValue } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { colors } from '@carevisit/shared';

const paths = {
  today: 'M6 21V8a6 6 0 0 1 12 0v13M3.5 21h17M14.5 13.5v1',
  schedule: 'M4 6.5h16v13H4zM4 11h16M8.5 4v4M15.5 4v4',
  you: 'M8 8.5a4 4 0 1 0 8 0a4 4 0 1 0-8 0M4.5 20.5c1-4 4-6 7.5-6s6.5 2 7.5 6',
  back: 'M14.5 5.5L8 12l6.5 6.5',
  mic: 'M12 3a3 3 0 0 1 3 3v5.5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3zM5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3',
  next: 'M9.5 5.5L16 12l-6.5 6.5',
  check: 'M5.5 12.5l4.5 4.5 9-10',
} as const;

interface IconProps {
  name: keyof typeof paths;
  color?: ColorValue;
  size?: number;
  strokeWidth?: number;
}

export function Icon({ name, color = colors.ink, size = 24, strokeWidth = 1.9 }: IconProps) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <Path
        d={paths[name]}
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

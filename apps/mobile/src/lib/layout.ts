import { useWindowDimensions } from 'react-native';

/** Screens stay one phone wide, also on a tablet or in a browser. */
export const COLUMN = 480;
export const GUTTER = 22;

export const useColumnWidth = (): number => Math.min(useWindowDimensions().width, COLUMN);

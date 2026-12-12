/** One piece of a drawing. The dashboard and the phone app draw the same shapes, in order. */
export interface Shape {
  d: string;
  /** A colour, or the name of a gradient that the drawing defines. */
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  opacity?: number;
}

export const fill = (color: string, d: string, opacity = 1): Shape => ({ d, fill: color, opacity });

export const line = (color: string, strokeWidth: number, d: string): Shape => ({
  d,
  stroke: color,
  strokeWidth,
});

export const circle = (x: number, y: number, r: number): string =>
  `M${x - r} ${y}a${r} ${r} 0 1 0 ${r * 2} 0a${r} ${r} 0 1 0 ${r * -2} 0z`;

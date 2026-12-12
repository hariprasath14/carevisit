import { houseDoorShapes, houseGradients, houseShapes, isHouseGradient } from '@carevisit/shared';
import type { HouseShape } from '@carevisit/shared';

const paint = (fill: string | undefined) =>
  fill === undefined ? 'none' : isHouseGradient(fill) ? `url(#house-${fill})` : fill;

const draw = ({ fill, ...shape }: HouseShape, i: number) => (
  <path key={i} {...shape} fill={paint(fill)} />
);

interface HouseProps {
  /** Opens the front door. */
  open: boolean;
  /** The part of the picture to show. The rest is cropped to fill the space. */
  viewBox: string;
  className?: string;
}

/** The house on the sign-in page. Use it once on a page. */
export function House({ open, viewBox, className }: HouseProps) {
  return (
    <svg
      viewBox={viewBox}
      preserveAspectRatio="xMidYMax slice"
      className={className}
      aria-hidden="true"
    >
      <defs>
        {Object.entries(houseGradients).map(([name, { from, to, x2, y2 }]) => (
          <linearGradient key={name} id={`house-${name}`} x1="0" y1="0" x2={x2} y2={y2}>
            <stop stopColor={from} />
            <stop offset="1" stopColor={to} />
          </linearGradient>
        ))}
      </defs>
      {houseShapes.map(draw)}
      <g
        className="origin-left transition-transform duration-1000 ease-in-out [transform-box:fill-box]"
        style={open ? { transform: 'scaleX(0.2) skewY(-7deg)' } : undefined}
      >
        {houseDoorShapes.map(draw)}
      </g>
    </svg>
  );
}

import { useMemo } from 'react';
import { doorPaletteFor, doorSceneShapes, houseNumber, sceneDoorShapes } from '@carevisit/shared';
import type { Shape } from '@carevisit/shared';

const draw = ({ fill = 'none', ...shape }: Shape, i: number) => (
  <path key={i} {...shape} fill={fill} />
);

interface FrontDoorProps {
  client: { id: string; address: string };
  open: boolean;
  className?: string;
}

/** The large picture of one client's front door. It crops what does not fit. */
export function FrontDoor({ client, open, className }: FrontDoorProps) {
  const { scene, door } = useMemo(() => {
    const palette = doorPaletteFor(client.id);
    return { scene: doorSceneShapes(palette), door: sceneDoorShapes(palette) };
  }, [client.id]);
  return (
    <svg
      viewBox="-200 36 800 366"
      preserveAspectRatio="xMidYMax slice"
      className={className}
      aria-hidden="true"
    >
      {scene.map(draw)}
      <text x="338" y="226" textAnchor="middle" fontSize="32" fontWeight="600" fill="#191922">
        {houseNumber(client.address)}
      </text>
      <g
        className="origin-left transition-transform duration-900 ease-in-out [transform-box:fill-box]"
        style={open ? { transform: 'scaleX(0.2) skewY(-7deg)' } : undefined}
      >
        {door.map(draw)}
      </g>
    </svg>
  );
}

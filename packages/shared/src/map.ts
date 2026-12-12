/** Places two points on a flat map made of square picture tiles (Web Mercator). */

export interface LatLng {
  lat: number;
  lng: number;
}

interface Pixel {
  x: number;
  y: number;
}

export interface MapTile {
  key: string;
  zoom: number;
  /** Which tile of the world this is. */
  column: number;
  row: number;
  /** Where it goes, in pixels from the top left of the map. */
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface FittedMap {
  tiles: MapTile[];
  home: Pixel;
  /** Null while the other point is not known. */
  here: Pixel | null;
  /** The check-in area around the home. */
  radius: number;
}

interface FitMapInput {
  home: LatLng;
  here: LatLng | null;
  radiusM: number;
  width: number;
  height: number;
}

/** Free map pictures. Always show the OpenStreetMap credit with them. */
export const MAP_TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

const TILE = 256;
const EARTH_AROUND_M = 40_075_017;
/** Room around the points, so a pin is never cut off. */
const EDGE = 34;
/** More at the bottom, where the map's credit is. */
const BOTTOM_EDGE = 48;
const CLOSEST_ZOOM = 17;

/** A place on a world that is 1 wide and 1 high. */
function toWorld({ lat, lng }: LatLng): Pixel {
  const sin = Math.sin((lat * Math.PI) / 180);
  return { x: lng / 360 + 0.5, y: 0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI) };
}

/** The closest map that shows the home with its whole check-in area, and the other point if it is known. */
export function fitMap({ home, here, radiusM, width, height }: FitMapInput): FittedMap {
  const homeAt = toWorld(home);
  const hereAt = here && toWorld(here);
  // Without another point, only the home counts.
  const other = hereAt ?? homeAt;
  const reach = radiusM / (EARTH_AROUND_M * Math.cos((home.lat * Math.PI) / 180));
  const left = Math.min(homeAt.x - reach, other.x);
  const right = Math.max(homeAt.x + reach, other.x);
  const top = Math.min(homeAt.y - reach, other.y);
  const bottom = Math.max(homeAt.y + reach, other.y);

  const scale = Math.min(
    (width - 2 * EDGE) / (right - left),
    (height - EDGE - BOTTOM_EDGE) / (bottom - top),
    TILE * 2 ** CLOSEST_ZOOM,
  );
  // Tiles are drawn at their own size or smaller, never larger, so they stay sharp.
  const zoom = Math.max(0, Math.ceil(Math.log2(scale / TILE)));
  const perSide = 2 ** zoom;
  const size = scale / perSide;
  const start = {
    x: ((left + right) / 2) * scale - width / 2,
    y: ((top + bottom) / 2) * scale - (height + EDGE - BOTTOM_EDGE) / 2,
  };
  const place = (at: Pixel): Pixel => ({ x: at.x * scale - start.x, y: at.y * scale - start.y });

  const tiles: MapTile[] = [];
  for (let row = Math.floor(start.y / size); row * size < start.y + height; row += 1) {
    if (row < 0 || row >= perSide) continue;
    for (let column = Math.floor(start.x / size); column * size < start.x + width; column += 1) {
      // Whole pixels, so no thin lines show between tiles.
      const edge = (index: number, from: number) => Math.round(index * size - from);
      tiles.push({
        key: `${zoom}/${column}/${row}`,
        zoom,
        column: ((column % perSide) + perSide) % perSide,
        row,
        left: edge(column, start.x),
        top: edge(row, start.y),
        width: edge(column + 1, start.x) - edge(column, start.x),
        height: edge(row + 1, start.y) - edge(row, start.y),
      });
    }
  }
  return { tiles, home: place(homeAt), here: hereAt && place(hereAt), radius: reach * scale };
}

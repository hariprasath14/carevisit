import { useQueries } from '@tanstack/react-query';
import { Platform } from 'react-native';
import type { MapTile } from '@carevisit/shared';

const TILES =
  process.env.EXPO_PUBLIC_MAP_TILES_URL || 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
/** OpenStreetMap asks every app to say what it is. A browser does that by itself. */
const headers = Platform.OS === 'web' ? undefined : { 'User-Agent': 'home-care-visit-app/1.0' };

/**
 * Loads one map picture. `Image` is not used for this, because on Android it does not
 * send the app's name, and OpenStreetMap then answers with an "Access blocked" picture.
 */
async function loadTile({ zoom, column, row }: MapTile, signal: AbortSignal): Promise<string> {
  const url = TILES.replace('{z}', String(zoom))
    .replace('{x}', String(column))
    .replace('{y}', String(row));
  const response = await fetch(url, { headers, signal });
  if (!response.ok || response.headers.has('x-blocked')) throw new Error('No map picture');
  const bytes = new Uint8Array(await response.arrayBuffer());
  let text = '';
  for (const byte of bytes) text += String.fromCharCode(byte);
  return `data:image/png;base64,${btoa(text)}`;
}

/** The pictures of a map, each loaded once while the app is open. */
export function useMapTiles(tiles: MapTile[]) {
  const results = useQueries({
    queries: tiles.map((tile) => ({
      queryKey: ['map-tile', tile.zoom, tile.column, tile.row],
      queryFn: ({ signal }: { signal: AbortSignal }) => loadTile(tile, signal),
      staleTime: Infinity,
      retry: false,
    })),
  });
  return {
    pictures: results.map(({ data }) => data),
    /** True when not one picture could be loaded. */
    failed: results.every(({ isError }) => isError),
  };
}

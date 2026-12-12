/** Colours for one client's front door drawing. Decoration only, never the real house. */
export interface DoorPalette {
  wall: string;
  siding: string;
  door: string;
  panel: string;
}

export const doorPalettes = [
  { wall: '#f3b49b', siding: '#eaa488', door: '#1d5a55', panel: '#2b736c' },
  { wall: '#b9d2e8', siding: '#a8c4de', door: '#e2533c', panel: '#f0705a' },
  { wall: '#f2cf73', siding: '#e9c25d', door: '#373b86', panel: '#4c51a8' },
  { wall: '#c7b9ea', siding: '#b9a9e1', door: '#b83362', panel: '#cf4c7a' },
  { wall: '#cfe0c3', siding: '#c0d3b3', door: '#2f5d8a', panel: '#41729f' },
  { wall: '#f4c6cf', siding: '#e9b5bf', door: '#6b2d4a', panel: '#84405f' },
  { wall: '#d8dce2', siding: '#c9ced6', door: '#d07f1d', panel: '#e2963a' },
  { wall: '#a9d5d0', siding: '#98c8c2', door: '#a83a2a', panel: '#c04f3d' },
] as const satisfies readonly DoorPalette[];

/** Picks a client's door colours from their ID, so they never change between screens. */
export function doorPaletteFor(clientId: string): DoorPalette {
  let hash = 0;
  for (const char of clientId) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return doorPalettes[hash % doorPalettes.length] ?? doorPalettes[0];
}

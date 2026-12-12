/** Colours for one client's front door drawing. Decoration only, never the real house. */
export interface DoorPalette {
  wall: string;
  siding: string;
  /** The shadow the door frame casts on the wall. */
  shade: string;
  door: string;
  panel: string;
  /** Which plant stands by the door in the large picture. */
  plant: 0 | 1 | 2;
}

export const doorPalettes = [
  {
    wall: '#f3b49b',
    siding: '#eaa488',
    shade: '#d98e71',
    door: '#1d5a55',
    panel: '#2b736c',
    plant: 0,
  },
  {
    wall: '#b9d2e8',
    siding: '#a8c4de',
    shade: '#8badcb',
    door: '#e2533c',
    panel: '#f0705a',
    plant: 1,
  },
  {
    wall: '#f2cf73',
    siding: '#e9c25d',
    shade: '#d3a840',
    door: '#373b86',
    panel: '#4c51a8',
    plant: 2,
  },
  {
    wall: '#c7b9ea',
    siding: '#b9a9e1',
    shade: '#9c89cd',
    door: '#b83362',
    panel: '#cf4c7a',
    plant: 0,
  },
  {
    wall: '#cfe0c3',
    siding: '#c0d3b3',
    shade: '#a5bc96',
    door: '#2f5d8a',
    panel: '#41729f',
    plant: 1,
  },
  {
    wall: '#f4c6cf',
    siding: '#e9b5bf',
    shade: '#d498a5',
    door: '#6b2d4a',
    panel: '#84405f',
    plant: 2,
  },
  {
    wall: '#d8dce2',
    siding: '#c9ced6',
    shade: '#aeb5c0',
    door: '#d07f1d',
    panel: '#e2963a',
    plant: 0,
  },
  {
    wall: '#a9d5d0',
    siding: '#98c8c2',
    shade: '#7dafa8',
    door: '#a83a2a',
    panel: '#c04f3d',
    plant: 1,
  },
] as const satisfies readonly DoorPalette[];

/** Picks a client's door colours from their ID, so they never change between screens. */
export function doorPaletteFor(clientId: string): DoorPalette {
  let hash = 0;
  for (const char of clientId) hash = (hash * 31 + (char.codePointAt(0) ?? 0)) >>> 0;
  return doorPalettes[hash % doorPalettes.length] ?? doorPalettes[0];
}

/** The number painted beside the door, such as "214" from "214 Maple Street". */
export const houseNumber = (address: string): string => /^\s*(\d+\w?)\b/.exec(address)?.[1] ?? '';

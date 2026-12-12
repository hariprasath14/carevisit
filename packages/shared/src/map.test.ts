import { describe, expect, it } from 'vitest';
import { fitMap } from './map';

const size = { width: 330, height: 200 };
const home = { lat: 13.0418, lng: 80.2341 };

describe('fitMap', () => {
  // 220 metres, 2 km, 19 km, and the other side of the world.
  it.each([
    { lat: 13.0438, lng: 80.2341 },
    { lat: 13.0418, lng: 80.2517 },
    { lat: 12.9, lng: 80.13 },
    { lat: 40.7, lng: -74 },
  ])('shows both points and the whole check-in area for $lat, $lng', (here) => {
    const map = fitMap({ home, here, radiusM: 150, ...size });
    for (const { x, y, r } of [
      { ...map.home, r: map.radius },
      { x: map.here?.x ?? 0, y: map.here?.y ?? 0, r: 0 },
    ]) {
      expect(x - r).toBeGreaterThan(20);
      expect(x + r).toBeLessThan(size.width - 20);
      expect(y - r).toBeGreaterThan(20);
      expect(y + r).toBeLessThan(size.height - 40);
    }
  });

  it('draws distances to scale', () => {
    // 0.002 degrees north is about 222 metres.
    const here = { lat: home.lat + 0.002, lng: home.lng };
    const map = fitMap({ home, here, radiusM: 150, ...size });
    expect((map.home.y - (map.here?.y ?? 0)) / map.radius).toBeCloseTo(222.6 / 150, 1);
  });

  it('covers the whole map with a few tiles, without gaps', () => {
    const here = { lat: 13.0418, lng: 80.2517 };
    const { tiles } = fitMap({ home, here, radiusM: 150, ...size });
    expect(tiles.length).toBeLessThanOrEqual(12);
    expect(Math.min(...tiles.map((tile) => tile.left))).toBeLessThanOrEqual(0);
    expect(Math.max(...tiles.map((tile) => tile.left + tile.width))).toBeGreaterThanOrEqual(330);
    expect(Math.min(...tiles.map((tile) => tile.top))).toBeLessThanOrEqual(0);
    expect(Math.max(...tiles.map((tile) => tile.top + tile.height))).toBeGreaterThanOrEqual(200);
    const area = tiles.reduce((sum, tile) => sum + tile.width * tile.height, 0);
    const columns = new Set(tiles.map((tile) => tile.left)).size;
    const rows = new Set(tiles.map((tile) => tile.top)).size;
    expect(columns * rows).toBe(tiles.length);
    expect(area).toBeGreaterThanOrEqual(330 * 200);
  });

  it('keeps the same tiles when the caregiver turns out to be at the door', () => {
    const before = fitMap({ home, here: null, radiusM: 150, ...size });
    const after = fitMap({ home, here: { lat: 13.0421, lng: 80.2345 }, radiusM: 150, ...size });
    expect(before.here).toBeNull();
    expect(after.here).not.toBeNull();
    expect(after.tiles).toEqual(before.tiles);
  });

  it('asks for the right tile of the world', () => {
    const { tiles } = fitMap({ home, here: home, radiusM: 150, ...size });
    const { zoom } = tiles[0] ?? { zoom: 0 };
    const column = Math.floor(((home.lng + 180) / 360) * 2 ** zoom);
    const angle = (home.lat * Math.PI) / 180;
    const row = Math.floor(((1 - Math.asinh(Math.tan(angle)) / Math.PI) / 2) * 2 ** zoom);
    expect(tiles).toContainEqual(expect.objectContaining({ column, row }));
  });
});

import { describe, expect, it } from 'vitest';
import { doorPaletteFor, doorPalettes, houseNumber } from './doors';

describe('doorPaletteFor', () => {
  it('always gives the same client the same door', () => {
    expect(doorPaletteFor('client-42')).toEqual(doorPaletteFor('client-42'));
  });

  it('uses every palette across many clients', () => {
    const used = new Set(Array.from({ length: 200 }, (_, i) => doorPaletteFor(`client-${i}`)));
    expect(used.size).toBe(doorPalettes.length);
  });
});

it('reads the house number from an address', () => {
  expect(houseNumber('214 Maple Street')).toBe('214');
  expect(houseNumber('7B Rose Terrace')).toBe('7B');
  expect(houseNumber('Rose Cottage')).toBe('');
});

import { describe, expect, it } from 'vitest';
import { doorPaletteFor, doorPalettes } from './doors';

describe('doorPaletteFor', () => {
  it('always gives the same client the same door', () => {
    expect(doorPaletteFor('client-42')).toEqual(doorPaletteFor('client-42'));
  });

  it('uses every palette across many clients', () => {
    const used = new Set(Array.from({ length: 200 }, (_, i) => doorPaletteFor(`client-${i}`)));
    expect(used.size).toBe(doorPalettes.length);
  });
});

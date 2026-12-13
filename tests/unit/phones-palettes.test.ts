import { describe, expect, it } from 'vitest';
import {
  contrastRatio,
  getPalette,
  isPaletteKey,
  mixHex,
  paletteStyle,
  POSTER_PALETTES,
  readableOn,
} from '@/lib/phones/palettes';

describe('poster palettes', () => {
  // [foreground, background, minimum]: text pairs need 4.5:1 (ink 7:1 for long copy), the accent 3:1 (non-text).
  const PAIRS = [
    ['ink', 'paper', 7],
    ['muted', 'paper', 4.5],
    ['bandInk', 'band', 4.5],
    ['bubbleInk', 'bubble', 4.5],
    ['accent', 'paper', 3],
  ] as const;

  for (const [key, palette] of Object.entries(POSTER_PALETTES)) {
    for (const theme of ['light', 'dark'] as const) {
      it(`${key} (${theme}) meets WCAG AA`, () => {
        const tokens = palette[theme];
        for (const [fg, bg, min] of PAIRS) {
          expect(contrastRatio(tokens[fg], tokens[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(min);
        }
      });
    }
  }

  it('writes both themes as custom properties and falls back to graphite', () => {
    const style = paletteStyle('navy') as Record<string, string>;
    expect(Object.keys(style)).toHaveLength(16);
    expect(style['--pl-paper']).toBe(POSTER_PALETTES.navy.light.paper);
    expect(style['--pd-band-ink']).toBe(POSTER_PALETTES.navy.dark.bandInk);
    expect(getPalette('nope')).toBe(POSTER_PALETTES.graphite);
    expect(getPalette(null)).toBe(POSTER_PALETTES.graphite);
  });

  it('recognises only its own keys', () => {
    expect(isPaletteKey('lilac')).toBe(true);
    expect(isPaletteKey('toString')).toBe(false);
    expect(isPaletteKey(42)).toBe(false);
  });
});

describe('colour helpers', () => {
  it('computes WCAG contrast', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#777777', '#777777')).toBe(1);
  });

  it('picks readable text for a swatch', () => {
    expect(readableOn('#ffffff')).toBe('#000000');
    expect(readableOn('#1f2a44')).toBe('#ffffff');
  });

  it('mixes colours and clamps the ratio', () => {
    expect(mixHex('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mixHex('#102030', '#ffffff', 0)).toBe('#102030');
    expect(mixHex('#102030', '#ffffff', 3)).toBe('#ffffff');
  });
});

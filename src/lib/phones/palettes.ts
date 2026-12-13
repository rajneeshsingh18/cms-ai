import type { CSSProperties } from 'react';

/**
 * Poster colour schemes for phone pages (ADR-016, docs/DESIGN_SYSTEM.md).
 *
 * The admin picks one per phone. The values live only here: `paletteStyle()`
 * writes them as inline custom properties (`--pl-*` light, `--pd-*` dark) and
 * globals.css maps them to `--poster-*` under the active theme, so a new
 * palette needs no CSS. tests/unit/phones-palettes.test.ts checks every text
 * pair against WCAG AA in both themes.
 */

export interface PosterTokens {
  /** Poster background. */
  paper: string;
  /** Headings and body text on paper (≥ 7:1). */
  ink: string;
  /** Secondary text on paper (≥ 4.5:1). */
  muted: string;
  /** Diagonal band background. */
  band: string;
  /** Text on the band (≥ 4.5:1). */
  bandInk: string;
  /** Rules, dots and icons on paper (non-text, ≥ 3:1). */
  accent: string;
  /** Camera bubbles. */
  bubble: string;
  /** Text on bubbles (≥ 4.5:1). */
  bubbleInk: string;
}

export interface PosterPalette {
  label: string;
  light: PosterTokens;
  dark: PosterTokens;
}

export const POSTER_PALETTES = {
  graphite: {
    label: 'Graphite',
    light: {
      paper: '#f3f4f6',
      ink: '#16181b',
      muted: '#4f5761',
      band: '#16181b',
      bandInk: '#ffffff',
      accent: '#d92d20',
      bubble: '#ffffff',
      bubbleInk: '#16181b',
    },
    dark: {
      paper: '#15171b',
      ink: '#eceef1',
      muted: '#a3abb5',
      band: '#eceef1',
      bandInk: '#0c0d10',
      accent: '#ff5a47',
      bubble: '#23272e',
      bubbleInk: '#eceef1',
    },
  },
  navy: {
    label: 'Navy and sand',
    light: {
      paper: '#efe9df',
      ink: '#1b2757',
      muted: '#4a5170',
      band: '#1b2757',
      bandInk: '#f6f1e8',
      accent: '#2c7a89',
      bubble: '#2a6f7d',
      bubbleInk: '#ffffff',
    },
    dark: {
      paper: '#121726',
      ink: '#e9e4da',
      muted: '#a9b0c6',
      band: '#e9e4da',
      bandInk: '#141a33',
      accent: '#5cc2d1',
      bubble: '#1d4f59',
      bubbleInk: '#f1f7f8',
    },
  },
  lilac: {
    label: 'Lilac and gold',
    light: {
      paper: '#f3edf6',
      ink: '#45195e',
      muted: '#5f4b6b',
      band: '#6f3590',
      bandInk: '#ffffff',
      accent: '#8a6500',
      bubble: '#f2cf73',
      bubbleInk: '#3a2600',
    },
    dark: {
      paper: '#1a1320',
      ink: '#efe6f4',
      muted: '#bfaecb',
      band: '#d9b8ec',
      bandInk: '#2b0f3b',
      accent: '#f2cf73',
      bubble: '#4a3a12',
      bubbleInk: '#fbe7b0',
    },
  },
  forest: {
    label: 'Forest',
    light: {
      paper: '#ecf2ea',
      ink: '#163a2a',
      muted: '#43574c',
      band: '#1e4d36',
      bandInk: '#f2f7f2',
      accent: '#b7791f',
      bubble: '#cfe3c6',
      bubbleInk: '#163a2a',
    },
    dark: {
      paper: '#111a15',
      ink: '#e4eee6',
      muted: '#a6b9ac',
      band: '#cfe3c6',
      bandInk: '#10281c',
      accent: '#e0b252',
      bubble: '#21402f',
      bubbleInk: '#e4eee6',
    },
  },
  ember: {
    label: 'Ember',
    light: {
      paper: '#f8eee8',
      ink: '#46170b',
      muted: '#6b4a40',
      band: '#ad3414',
      bandInk: '#ffffff',
      accent: '#b45309',
      bubble: '#ffd8c4',
      bubbleInk: '#46170b',
    },
    dark: {
      paper: '#1c1210',
      ink: '#f6e7e1',
      muted: '#c8aca2',
      band: '#ffb59c',
      bandInk: '#3a1208',
      accent: '#f59e0b',
      bubble: '#4a2116',
      bubbleInk: '#ffe3d6',
    },
  },
} as const satisfies Record<string, PosterPalette>;

export type PaletteKey = keyof typeof POSTER_PALETTES;

export const PALETTE_KEYS = Object.keys(POSTER_PALETTES) as PaletteKey[];

export const DEFAULT_PALETTE: PaletteKey = 'graphite';

export function isPaletteKey(value: unknown): value is PaletteKey {
  return typeof value === 'string' && Object.prototype.hasOwnProperty.call(POSTER_PALETTES, value);
}

export function getPalette(key: string | null | undefined): PosterPalette {
  return POSTER_PALETTES[isPaletteKey(key) ? key : DEFAULT_PALETTE];
}

const TOKEN_VARS: Record<keyof PosterTokens, string> = {
  paper: 'paper',
  ink: 'ink',
  muted: 'muted',
  band: 'band',
  bandInk: 'band-ink',
  accent: 'accent',
  bubble: 'bubble',
  bubbleInk: 'bubble-ink',
};

/**
 * Inline style for an element with the `poster` class: both themes' values,
 * so switching theme needs no re-render (globals.css picks `--pl-*` or `--pd-*`).
 */
export function paletteStyle(key: string | null | undefined): CSSProperties {
  const palette = getPalette(key);
  const style: Record<string, string> = {};
  for (const [token, name] of Object.entries(TOKEN_VARS) as [keyof PosterTokens, string][]) {
    style[`--pl-${name}`] = palette.light[token];
    style[`--pd-${name}`] = palette.dark[token];
  }
  return style as CSSProperties;
}

function channel(value: number): number {
  const v = value / 255;
  return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
}

function luminance(hex: string): number {
  const c = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => channel(Number.parseInt(c.slice(i, i + 2), 16))) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** WCAG 2 contrast ratio between two #rrggbb colours (1–21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** Black or white, whichever reads better on a swatch colour (for labels on colour chips). */
export function readableOn(hex: string): '#000000' | '#ffffff' {
  return contrastRatio(hex, '#000000') >= contrastRatio(hex, '#ffffff') ? '#000000' : '#ffffff';
}

/** Mixes two #rrggbb colours: t = 0 gives `a`, t = 1 gives `b`. For shading phone bodies. */
export function mixHex(a: string, b: string, t: number): string {
  const parse = (hex: string): [number, number, number] => {
    const c = hex.replace('#', '');
    return [0, 2, 4].map((i) => Number.parseInt(c.slice(i, i + 2), 16)) as [number, number, number];
  };
  const [x, y] = [parse(a), parse(b)];
  const k = Math.min(1, Math.max(0, t));
  return `#${x
    .map((value, i) =>
      Math.round(value + ((y[i] as number) - value) * k)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('')}`;
}

/**
 * Pure numbers and maths for the phone-page motion layer (ADR-018): no DOM,
 * no GSAP, so they are unit-tested and shared by ./runtime.ts.
 */

/** The public header is sticky and 64 px tall: nothing under it is visible. */
export const HEADER_OFFSET = 64;

/** Entrance for [data-reveal] and [data-reveal-stagger] children (ui-animation: 400–600 ms, 10–16 px). */
export const REVEAL = { duration: 0.55, rise: 12, stagger: 0.06, ease: 'power3.out' } as const;
export const COUNTUP = { duration: 0.9, ease: 'power2.out' } as const;
export const DRAW = { duration: 0.9, ease: 'power2.out' } as const;
export const GROW = { duration: 0.7, ease: 'power3.out', stagger: 0.06 } as const;

/**
 * Opacity of the giant stat in story chapters that are not active. The stat
 * is large text, and at 0.5 it keeps at least 3:1 contrast in both themes.
 * Body text in the chapters is never dimmed.
 */
export const STORY_DIM = 0.5;

/**
 * Viewport y (px from the top) that an element's top must pass before it is
 * revealed: 12% of the visible area (below the header) above the bottom edge.
 */
export function revealStartLine(viewportHeight: number, header = HEADER_OFFSET, fraction = 0.12): number {
  const visible = Math.max(0, viewportHeight - header);
  return Math.round(viewportHeight - visible * fraction);
}

/** True when an element whose top is at `top` (viewport px) starts below the visible viewport. */
export function isBelowViewport(top: number, viewportHeight: number): boolean {
  return top >= viewportHeight;
}

/**
 * The story's reading line, in viewport px: 40% down the part of the viewport
 * where chapters can be read (under the header, nav and, on phones, the plate).
 */
export function readingLine(viewportHeight: number, visibleTop: number, ratio = 0.4): number {
  const top = Math.max(0, Math.min(visibleTop, viewportHeight));
  return top + (viewportHeight - top) * ratio;
}

/**
 * Half the scroll distance (px) over which the plate moves from one chapter's
 * state to the next: 12% of the viewport, but never more than 30% of the
 * shortest chapter, so every chapter keeps a still "hold".
 */
export function storyHalfWindow(viewportHeight: number, chapterHeights: readonly number[]): number {
  const shortest = chapterHeights.length > 0 ? Math.min(...chapterHeights) : viewportHeight;
  return Math.max(16, Math.min(viewportHeight * 0.12, shortest * 0.3));
}

/**
 * Where each transition is centred, in px from the top of the chapter list:
 * first the intro (finished as the list's top reaches the reading line), then
 * one at the top of every chapter after the first.
 */
export function storyCenters(chapterTops: readonly number[], half: number): number[] {
  return [-half, ...chapterTops.slice(1)];
}

const clamp01 = (value: number): number => (value <= 0 ? 0 : value >= 1 ? 1 : value);

/**
 * The story timeline's time for a reading-line position (px from the top of
 * the chapter list). Time k is the still state of step k (0 = intro, k = the
 * k-th chapter); between steps it ramps linearly across a window of 2 × half
 * px centred on each transition. Monotonic, continuous, in [0, centers.length].
 */
export function storyTime(position: number, centers: readonly number[], half: number): number {
  const span = Math.max(1, half * 2);
  return centers.reduce((time, centre) => time + clamp01((position - (centre - half)) / span), 0);
}

/** How far the reading line is through the chapter list, 0–1 (the rail's fill). */
export function railProgress(position: number, length: number): number {
  return length > 0 ? clamp01(position / length) : 0;
}

/** The plate's pose for a step, read from a chapter's data-story-* attributes. */
export interface PlateState {
  view: string;
  rotate: number;
  scale: number;
  x: number;
  y: number;
}

const toNumber = (value: string | undefined, fallback: number): number => {
  const parsed = value === undefined || value.trim() === '' ? Number.NaN : Number(value);
  return Number.isFinite(parsed) ? parsed : fallback;
};

/** Reads data-story-view / -rotate / -scale / -x / -y (an element's dataset). */
export function plateFromData(data: Readonly<Record<string, string | undefined>>): PlateState {
  const scale = toNumber(data.storyScale, 1);
  return {
    view: data.storyView ?? 'front',
    rotate: toNumber(data.storyRotate, 0),
    scale: scale > 0 ? scale : 1,
    x: toNumber(data.storyX, 0),
    y: toNumber(data.storyY, 0),
  };
}

/** The pose before the first chapter: a little smaller, lower and tilted, settling as the story scrolls in. */
export function introPlate(first: PlateState): PlateState {
  return {
    ...first,
    rotate: first.rotate - 8,
    scale: Math.round(first.scale * 0.9 * 1000) / 1000,
    y: first.y + 4,
  };
}

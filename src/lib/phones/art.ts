/**
 * The generic phone's back-view layout, in PhoneIllustration's drawing units
 * (a 200 × 400 viewBox, body at x 8–192, y 4–396). The SVG drawing and the 3D
 * turntable (src/components/phones/viewer/geometry.ts) both read it, so the
 * model sits exactly over the drawing when the canvas crossfades in.
 * Pure and client-safe.
 */

export const MAX_LENSES = 5;

/** Lens centres, in the order they are added: one column, then a second. */
export const LENS_SLOTS: readonly (readonly [number, number])[] = [
  [52, 54],
  [52, 96],
  [52, 138],
  [94, 54],
  [94, 96],
];

/** Side keys on the long edge: where each starts (y) and how long it is. */
export const SIDE_KEYS: readonly { top: number; length: number }[] = [
  { top: 104, length: 30 },
  { top: 146, length: 56 },
];

/** Whole numbers from 0 to MAX_LENSES; NaN gives 0. */
export function clampLensCount(count: number): number {
  if (Number.isNaN(count)) return 0;
  return Math.max(0, Math.min(MAX_LENSES, Math.round(count)));
}

/** The flash's centre. It moves once a second column of lenses needs the space. */
export function flashSlot(lensCount: number): readonly [number, number] {
  const count = clampLensCount(lensCount);
  return count <= 3 ? [90, 46] : count === 4 ? [94, 132] : [94, 136];
}

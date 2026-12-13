import { DEFAULT_BODY_HEX } from '@/lib/phones/format';
import { readableOn } from '@/lib/phones/palettes';
import type { ColorOption } from '@/lib/phones/types';

/**
 * Pure helpers for the turntable's controls (./PhoneViewer.tsx). No DOM
 * globals and no three.js, so they ship in the page's first-load chunk and run
 * in Node for the unit tests (tests/unit/phones-viewer.test.ts).
 *
 * Angles are degrees. 0° shows the back (the drawing's view), 90° the right
 * side as you hold the phone (the side with the keys), 180° the front and
 * 270° the left side. Turning towards 90° moves the near surface to the
 * right, the same way a drag to the right does.
 */

/** Slider step: 72 stops a turn, so arrow keys and screen readers move in useful steps. */
export const ROTATE_STEP = 5;

const HEX = /^#[0-9a-f]{6}$/i;

/** Any angle → [0, 360). Non-finite input gives 0. */
export function normalizeDegrees(degrees: number): number {
  if (!Number.isFinite(degrees)) return 0;
  const turned = degrees % 360;
  const positive = turned < 0 ? turned + 360 : turned;
  // `+ 0` turns -0 into 0; a tiny negative angle can round up to exactly 360.
  return positive >= 360 ? 0 : positive + 0;
}

/** The slider value for an angle: normalised and snapped to the step; 360 wraps to 0. */
export function snapDegrees(degrees: number, step: number = ROTATE_STEP): number {
  const snapped = Math.round(normalizeDegrees(degrees) / step) * step;
  return snapped >= 360 ? 0 : snapped;
}

/** Signed shortest turn from one angle to another, in degrees, in (-180, 180]. */
export function shortestTurn(fromDegrees: number, toDegrees: number): number {
  const turn = normalizeDegrees(toDegrees - fromDegrees);
  return turn > 180 ? turn - 360 : turn;
}

export type Orientation = 'back' | 'right side' | 'front' | 'left side';

/** Which face is towards the reader, in quarters centred on each face. */
export function orientationName(degrees: number): Orientation {
  const angle = normalizeDegrees(degrees);
  if (angle < 45 || angle >= 315) return 'back';
  if (angle < 135) return 'right side';
  if (angle < 225) return 'front';
  return 'left side';
}

/** aria-valuetext for the Rotate slider: "90 degrees, right side". */
export function angleValueText(degrees: number): string {
  const angle = snapDegrees(degrees);
  return `${angle} degrees, ${orientationName(angle)}`;
}

export interface Swatch {
  name: string;
  /** Lower-case #rrggbb; the neutral body colour when the stored value is not a hex colour. */
  hex: string;
  /** Black or white, whichever reads better on the swatch: the check mark's colour. */
  ink: '#000000' | '#ffffff';
}

/** The colour radios, in the admin's order. */
export function colorSwatches(colors: readonly ColorOption[]): Swatch[] {
  return colors.map((color, index) => {
    const hex = HEX.test(color.hex) ? color.hex.toLowerCase() : DEFAULT_BODY_HEX;
    return { name: color.name.trim() || `Colour ${index + 1}`, hex, ink: readableOn(hex) };
  });
}

/** Accessible name of the stage. Says plainly that the model is generic, not the real design. */
export function stageLabel(phoneName: string, colourName: string | null): string {
  return colourName
    ? `${phoneName} in ${colourName}, drawn as a generic phone`
    : `${phoneName}, drawn as a generic phone`;
}

export type ViewerStatus = 'idle' | 'ask' | 'loading' | 'ready' | 'unavailable';

/**
 * What the polite live region says when the viewer's status changes; null
 * stays quiet. A view that loaded by itself fails silently (the drawing just
 * stays), but one lost after it was showing always says why its controls went.
 */
export function statusMessage(status: ViewerStatus, requested: boolean, lost: boolean): string | null {
  if (status === 'ready' && requested) return '3D view ready. Drag the phone or use the Rotate slider to turn it.';
  if (status !== 'unavailable') return null;
  if (lost) return 'The 3D view stopped. Showing the drawing instead.';
  return requested ? 'The 3D view could not load on this device.' : null;
}

/**
 * Call just before focusable controls unmount: if focus is inside `scope`, it
 * moves to `fallback`, an element that stays, so it never drops to the page.
 * Takes only what it uses, so the tests run it in Node.
 */
export function rescueFocus<T>(
  scope: { contains(node: T): boolean } | null,
  active: T | null,
  fallback: { focus(options?: FocusOptions): void } | null,
): void {
  if (scope && fallback && active !== null && scope.contains(active)) fallback.focus({ preventScroll: true });
}

export type LoadDecision = 'unavailable' | 'ask' | 'wait' | 'load';

export interface LoadSignals {
  /** The browser has WebGL 2, which three.js needs. */
  webgl: boolean;
  /** Data Saver (or prefers-reduced-data) is on: load only when asked. */
  saveData: boolean;
  /** The reader pressed "Load 3D view". */
  requested: boolean;
  /** The reader has scrolled, clicked, tapped or pressed a key on the page. */
  interacted: boolean;
  /** The stage is within about 300 px of the viewport. */
  near: boolean;
}

/**
 * When to fetch three.js. Never on page load: only once the reader has
 * interacted with the page and the stage is close, so it stays out of
 * Lighthouse runs and away from readers who never scroll that far.
 */
export function loadDecision(signals: LoadSignals): LoadDecision {
  if (!signals.webgl) return 'unavailable';
  if (signals.requested) return 'load';
  if (signals.saveData) return 'ask';
  return signals.interacted && signals.near ? 'load' : 'wait';
}

/** `navigator.connection.saveData`, read defensively: most browsers have no `connection`. */
export function readSaveData(navigatorLike: unknown): boolean {
  if (typeof navigatorLike !== 'object' || navigatorLike === null) return false;
  const connection: unknown = (navigatorLike as { connection?: unknown }).connection;
  if (typeof connection !== 'object' || connection === null) return false;
  return (connection as { saveData?: unknown }).saveData === true;
}

/** Whether a global scope (window) exposes WebGL 2. Creating a context can still fail; the scene handles that. */
export function hasWebGL2(scope: unknown): boolean {
  if (typeof scope !== 'object' || scope === null) return false;
  return typeof (scope as { WebGL2RenderingContext?: unknown }).WebGL2RenderingContext === 'function';
}

import { DEFAULT_BODY_HEX } from '@/lib/phones/format';
import { clampLensCount, flashSlot, LENS_SLOTS, MAX_LENSES, SIDE_KEYS } from '@/lib/phones/art';
import { mixHex } from '@/lib/phones/palettes';

export { clampLensCount, MAX_LENSES };

/**
 * Pure numbers for the 3D phone in ./scene.ts: sizes, lens layout, colours,
 * camera framing and drag physics. No three.js and no DOM, so the unit tests
 * run in Node (tests/unit/phones-viewer.test.ts) and only the lazy scene
 * chunk ships this file.
 *
 * The model is PhoneIllustration in 3D. Its drawing is a 200 × 400 viewBox
 * with the body at x 8–192, y 4–396 (184 × 392). One drawing unit is ART_UNIT
 * scene units, so the body is 2 units tall and every lens sits where the
 * drawing puts it: the canvas can crossfade over the drawing without a jump.
 * Scene axes: x right, y up, the back facing +z (towards the camera at 0°).
 */

const HEX = /^#[0-9a-f]{6}$/i;

/** PhoneIllustration's body in its own units. */
const ART = { width: 184, height: 392, centerX: 100, centerY: 200, radius: 32, viewHeight: 400 } as const;

/** Scene units per drawing unit. */
export const ART_UNIT = 2 / ART.height;

export const PHONE = {
  height: 2,
  width: ART.width * ART_UNIT,
  /** About 9 mm on a 163 mm phone. */
  depth: 0.11,
  cornerRadius: ART.radius * ART_UNIT,
  /** The rounded edge: how far the bevel reaches in from the side and along the depth. */
  bevel: 0.03,
  /** How far the camera island stands proud of the back (about 0.7 mm). */
  islandRise: 0.008,
  /** How far each lens ring stands proud of the island. */
  lensRise: 0.02,
} as const;

/** Share of the drawing's height taken by the body (392 of 400 units). */
export const BODY_SHARE = ART.height / ART.viewHeight;

export interface Point {
  x: number;
  y: number;
}

/** The drawing's lens ring, lens glass and flash radii, and the island's margin round them. */
const RING_RADIUS = 18;
const GLASS_RADIUS = 12;
const FLASH_RADIUS = 5.5;
const ISLAND_PADDING = 8;

/** A point in the drawing (y down) → the back face of the model (y up, origin at the centre). */
export function artToScene(x: number, y: number): Point {
  return { x: (x - ART.centerX) * ART_UNIT, y: (ART.centerY - y) * ART_UNIT };
}

export interface LensLayout {
  lenses: Point[];
  /** Null when there are no rear cameras: the drawing has no flash then either. */
  flash: Point | null;
  ringRadius: number;
  glassRadius: number;
  flashRadius: number;
}

export function lensLayout(lensCount: number): LensLayout {
  const count = clampLensCount(lensCount);
  const [flashX, flashY] = flashSlot(count);
  return {
    lenses: LENS_SLOTS.slice(0, count).map(([x, y]) => artToScene(x, y)),
    flash: count > 0 ? artToScene(flashX, flashY) : null,
    ringRadius: RING_RADIUS * ART_UNIT,
    glassRadius: GLASS_RADIUS * ART_UNIT,
    flashRadius: FLASH_RADIUS * ART_UNIT,
  };
}

export interface CameraIsland {
  /** Centre on the back face. */
  center: Point;
  width: number;
  height: number;
  /** Corner radius: concentric with the outer lens rings. */
  radius: number;
}

/**
 * The raised camera island: a rounded plate round the lenses and the flash,
 * the same margin clear of each, so it follows the drawing's layout for every
 * lens count. Null without rear cameras.
 */
export function cameraIsland(lensCount: number): CameraIsland | null {
  const count = clampLensCount(lensCount);
  if (count === 0) return null;
  const [flashX, flashY] = flashSlot(count);
  const slots = LENS_SLOTS.slice(0, count);
  const left = Math.min(flashX - FLASH_RADIUS, ...slots.map(([x]) => x - RING_RADIUS)) - ISLAND_PADDING;
  const right = Math.max(flashX + FLASH_RADIUS, ...slots.map(([x]) => x + RING_RADIUS)) + ISLAND_PADDING;
  const top = Math.min(flashY - FLASH_RADIUS, ...slots.map(([, y]) => y - RING_RADIUS)) - ISLAND_PADDING;
  const bottom = Math.max(flashY + FLASH_RADIUS, ...slots.map(([, y]) => y + RING_RADIUS)) + ISLAND_PADDING;
  return {
    center: artToScene((left + right) / 2, (top + bottom) / 2),
    width: (right - left) * ART_UNIT,
    height: (bottom - top) * ART_UNIT,
    radius: (RING_RADIUS + ISLAND_PADDING) * ART_UNIT,
  };
}

export interface SideKey {
  /** Centre height. */
  y: number;
  length: number;
  /** Half-thickness across the side. */
  radius: number;
  /** Centre across the width: just outside the left edge, seen from behind. */
  x: number;
}

/** The two side keys: 3.5 units thick in the drawing, standing 2.5 units proud of the edge. */
export function sideKeys(): SideKey[] {
  const radius = 1.75 * ART_UNIT;
  const x = -PHONE.width / 2 - 2.5 * ART_UNIT + radius;
  return SIDE_KEYS.map(({ top, length }) => ({
    y: artToScene(0, top + length / 2).y,
    length: length * ART_UNIT,
    radius,
    x,
  }));
}

export interface PhoneShades {
  base: string;
  /** Lighter body colour (the drawing's gradient start). */
  light: string;
  /** Darker body colour (the drawing's lens rings). */
  shade: string;
  /** The metal frame: the body colour pulled towards brushed aluminium. */
  frame: string;
}

/** Material colours from one body colour, derived the way PhoneIllustration shades it. */
export function phoneShades(hex: string | null | undefined): PhoneShades {
  const base = typeof hex === 'string' && HEX.test(hex) ? hex.toLowerCase() : DEFAULT_BODY_HEX;
  return {
    base,
    light: mixHex(base, '#ffffff', 0.3),
    shade: mixHex(base, '#000000', 0.34),
    frame: mixHex(base, '#c3c8cf', 0.45),
  };
}

export interface GradientStop {
  offset: number;
  color: string;
}

export interface ScreenArt {
  /** Diagonal wash, top left to bottom right. */
  stops: GradientStop[];
  /** Soft light patch, top left. */
  glow: string;
  /** Soft dark patch, bottom right. */
  shade: string;
  /** Black border round the display, as a share of the texture width. */
  bezel: number;
  /** Display corner radius, as a share of the texture width. */
  radius: number;
  /** Punch-hole camera centre, as a share of the texture height. */
  cameraY: number;
  /** Punch-hole radius, as a share of the texture width. */
  cameraRadius: number;
}

/**
 * The switched-off screen: PhoneIllustration's front-view wallpaper, dimmed
 * to a dark, subtle wash of the body colour. Proportions come from the
 * drawing's front view (glass 179 × 387 units, display inset 4.5, radius 25).
 */
export function screenArt(hex: string | null | undefined): ScreenArt {
  const { base, light } = phoneShades(hex);
  return {
    stops: [
      { offset: 0, color: mixHex(light, '#000000', 0.45) },
      { offset: 0.55, color: mixHex(base, '#000000', 0.7) },
      { offset: 1, color: '#030405' },
    ],
    glow: mixHex(base, '#ffffff', 0.62),
    shade: mixHex(base, '#000000', 0.45),
    bezel: 4.5 / 179,
    radius: 25 / 179,
    cameraY: 20.5 / 387,
    cameraRadius: 5.5 / 179,
  };
}

/** "#rrggbb" + alpha → "rgba(r, g, b, a)" for canvas gradients. */
export function rgba(hex: string, alpha: number): string {
  const value = (HEX.test(hex) ? hex : DEFAULT_BODY_HEX).slice(1);
  const [r, g, b] = [0, 2, 4].map((i) => Number.parseInt(value.slice(i, i + 2), 16));
  const a = Number.isFinite(alpha) ? Math.min(1, Math.max(0, alpha)) : 1;
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

export interface CameraFit {
  distance: number;
  /** For PerspectiveCamera.setViewOffset: shifts the picture without tilting the camera. */
  offsetX: number;
  offsetY: number;
}

export interface FitInput {
  /** Canvas size in CSS pixels. */
  width: number;
  height: number;
  /** Where the drawing's body is centred, in canvas pixels from the top left. */
  centerX: number;
  centerY: number;
  /** The drawing's body height in pixels: the model's back face is framed to match it. */
  bodyPx: number;
  fovDegrees: number;
}

/**
 * Camera distance and lens shift that lay the model's back face (at
 * depth / 2 in front of the turning axis) exactly over the drawing, so the
 * crossfade from the drawing to the canvas does not jump.
 */
export function fitCamera({ width, height, centerX, centerY, bodyPx, fovDegrees }: FitInput): CameraFit {
  const tan = Math.tan((fovDegrees * Math.PI) / 360);
  const body = Math.max(1, bodyPx);
  return {
    distance: PHONE.depth / 2 + (PHONE.height * height) / (2 * body * tan),
    offsetX: width / 2 - centerX,
    offsetY: height / 2 - centerY,
  };
}

/** Turntable feel. Speeds in radians per second, times in seconds unless named Ms. */
export const PHYSICS = {
  /** Idle spin: a turn about every 18 s. */
  spinSpeed: 0.35,
  /** Time constant for the idle spin to start and stop. */
  spinEase: 0.6,
  /** Inertia decay per second after a flick. */
  friction: 3.2,
  minVelocity: 0.02,
  maxVelocity: 3 * Math.PI,
  /** A release this long after the last move is a stop, not a flick. */
  staleMs: 80,
  /** Pointer samples used to measure a flick. */
  windowMs: 100,
  /** Horizontal travel before a touch counts as a drag rather than a scroll. */
  slopPx: 6,
  /** Longest simulated step, so a stalled frame does not fling the phone. */
  maxStep: 1 / 30,
} as const;

/** Radians per pixel of drag: the stage's full width turns the phone 225°. */
export function dragSensitivity(widthPx: number): number {
  return (1.25 * Math.PI) / Math.max(200, Number.isFinite(widthPx) ? widthPx : 0);
}

export interface DragSample {
  /** Event timestamp, ms. */
  t: number;
  /** clientX, px. */
  x: number;
}

/** Flick speed at release, rad/s, from the last ~100 ms of pointer samples. 0 when the pointer had stopped. */
export function releaseVelocity(samples: readonly DragSample[], releasedAt: number, radiansPerPixel: number): number {
  const last = samples[samples.length - 1];
  if (!last || releasedAt - last.t > PHYSICS.staleMs) return 0;
  const first = samples.find((sample) => last.t - sample.t <= PHYSICS.windowMs);
  if (!first || last.t <= first.t) return 0;
  const velocity = ((last.x - first.x) / (last.t - first.t)) * 1000 * radiansPerPixel;
  return Math.max(-PHYSICS.maxVelocity, Math.min(PHYSICS.maxVelocity, velocity));
}

/** Inertia after one step of `dt` seconds; snaps to 0 once too slow to see. */
export function decayVelocity(velocity: number, dt: number): number {
  const next = velocity * Math.exp(-PHYSICS.friction * Math.max(0, dt));
  return Math.abs(next) < PHYSICS.minVelocity ? 0 : next;
}

/** Frame-rate-independent exponential approach; lands exactly on the target when close. */
export function approach(current: number, target: number, dt: number, timeConstant: number): number {
  if (timeConstant <= 0) return target;
  const next = target + (current - target) * Math.exp(-Math.max(0, dt) / timeConstant);
  return Math.abs(next - target) < 1e-4 ? target : next;
}

export function easeOutCubic(progress: number): number {
  const t = Math.min(1, Math.max(0, progress));
  return 1 - (1 - t) ** 3;
}

/** Seconds for a Front/Back turn: 0.45 s for a nudge up to 0.8 s for a half turn. */
export function turnDuration(degrees: number): number {
  return 0.45 + 0.35 * (Math.min(180, Math.abs(degrees)) / 180);
}

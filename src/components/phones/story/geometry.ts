import { LENS_SLOTS, clampLensCount } from '@/lib/phones/art';

/**
 * Drawing geometry for the story plate (ADR-018). Pure and unit-tested.
 *
 * The plate draws in one box of 320 × 480 units. The phone, PhoneIllustration's
 * 200 × 400 viewBox, sits inside it at (60, 20), which leaves room around the
 * body for the design chapter's dimension lines. Every mark is drawn in these
 * units, so it scales and rotates with the phone.
 */

export interface Point {
  x: number;
  y: number;
}

export const DEVICE_BOX = { width: 320, height: 480 } as const;

/** Top-left corner of the phone inside the device box. */
export const PHONE_ORIGIN = { x: 60, y: 20 } as const;

/** The phone inside the device box, as CSS percentages (for the illustration layers). */
export const PHONE_INSET = {
  left: (PHONE_ORIGIN.x / DEVICE_BOX.width) * 100,
  top: (PHONE_ORIGIN.y / DEVICE_BOX.height) * 100,
  width: (200 / DEVICE_BOX.width) * 100,
  height: (400 / DEVICE_BOX.height) * 100,
} as const;

/** The number of lenses PhoneIllustration actually draws for a count (0–5). */
export function drawnLensCount(count: number): number {
  return clampLensCount(count);
}

/** Lens centres in device units, from the same slots PhoneIllustration's back view draws. */
export function lensCentres(count: number): Point[] {
  return LENS_SLOTS.slice(0, drawnLensCount(count)).map(([x, y]) => ({ x: x + PHONE_ORIGIN.x, y: y + PHONE_ORIGIN.y }));
}

const round1 = (value: number): number => Math.round(value * 10) / 10;

export interface PlateTransform {
  /** Degrees, clockwise. */
  rotate: number;
  scale: number;
  /** Translation in % of the device box (GSAP xPercent / yPercent). */
  x: number;
  y: number;
}

/**
 * The transform that zooms the plate into the camera module: scale and rotate
 * about the box centre (GSAP's default origin), then translate so the
 * lenses' centroid lands on `target`. Without lenses there is nothing to zoom
 * into, so it returns a plain tilt.
 */
export function cameraZoom(
  count: number,
  { scale = 1.45, rotate = 3, target = { x: 160, y: 196 } }: { scale?: number; rotate?: number; target?: Point } = {},
): PlateTransform {
  const lenses = lensCentres(count);
  if (lenses.length === 0) return { rotate, scale: 1, x: 0, y: 0 };
  const centroid = {
    x: lenses.reduce((sum, p) => sum + p.x, 0) / lenses.length,
    y: lenses.reduce((sum, p) => sum + p.y, 0) / lenses.length,
  };
  const centre = { x: DEVICE_BOX.width / 2, y: DEVICE_BOX.height / 2 };
  const angle = (rotate * Math.PI) / 180;
  const vx = (centroid.x - centre.x) * scale;
  const vy = (centroid.y - centre.y) * scale;
  // CSS rotation is clockwise with y pointing down.
  const landed = {
    x: centre.x + vx * Math.cos(angle) - vy * Math.sin(angle),
    y: centre.y + vx * Math.sin(angle) + vy * Math.cos(angle),
  };
  return {
    rotate,
    scale,
    x: round1(((target.x - landed.x) / DEVICE_BOX.width) * 100),
    y: round1(((target.y - landed.y) / DEVICE_BOX.height) * 100),
  };
}

/** Moves a point in phone units into device units. */
function onPhone(x: number, y: number): Point {
  return { x: x + PHONE_ORIGIN.x, y: y + PHONE_ORIGIN.y };
}

const fmt = (value: number): string => String(round1(value));

/** A short line across `point`, perpendicular to the unit vector (ux, uy). */
function tick(point: Point, ux: number, uy: number, half: number): string {
  return `M${fmt(point.x - uy * half)} ${fmt(point.y + ux * half)}L${fmt(point.x + uy * half)} ${fmt(point.y - ux * half)}`;
}

export interface DiagonalMark {
  /** The measuring line, corner to corner across the screen. */
  line: string;
  /** End ticks. */
  ticks: string;
  /** Where the size label sits. */
  label: Point;
}

/** The screen diagonal of the front view (its size is measured corner to corner). */
export function diagonalMark(): DiagonalMark {
  // PhoneIllustration's screen spans x 15–185, y 11–389; stay clear of its rounded corners.
  const from = onPhone(31, 27);
  const to = onPhone(169, 373);
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const ux = (to.x - from.x) / length;
  const uy = (to.y - from.y) / length;
  return {
    line: `M${fmt(from.x)} ${fmt(from.y)}L${fmt(to.x)} ${fmt(to.y)}`,
    ticks: `${tick(from, ux, uy, 9)}${tick(to, ux, uy, 9)}`,
    label: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 },
  };
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
  rx: number;
}

export interface ChipMark {
  outer: Box;
  inner: Box;
  /** Four pins on each side, as one path. */
  pins: string;
}

/** A generic chip outline in the middle of the screen. */
export function chipMark(): ChipMark {
  const centre = onPhone(100, 200);
  const size = 76;
  const half = size / 2;
  const outer = { x: centre.x - half, y: centre.y - half, width: size, height: size, rx: 12 };
  const inner = { x: centre.x - 22, y: centre.y - 22, width: 44, height: 44, rx: 6 };
  const offsets = [-21, -7, 7, 21];
  const length = 11;
  const pins = offsets
    .map(
      (o) =>
        `M${fmt(centre.x + o)} ${fmt(outer.y)}v${-length}` +
        `M${fmt(centre.x + o)} ${fmt(outer.y + size)}v${length}` +
        `M${fmt(outer.x)} ${fmt(centre.y + o)}h${-length}` +
        `M${fmt(outer.x + size)} ${fmt(centre.y + o)}h${length}`,
    )
    .join('');
  return { outer, inner, pins };
}

export interface BatteryMark {
  body: Box;
  terminal: Box;
  cells: Box[];
}

/** A generic battery outline with four cells, in the middle of the screen. */
export function batteryMark(): BatteryMark {
  const centre = onPhone(100, 204);
  const width = 66;
  const height = 116;
  const body = { x: centre.x - width / 2, y: centre.y - height / 2, width, height, rx: 11 };
  const terminal = { x: centre.x - 12, y: body.y - 10, width: 24, height: 10, rx: 3 };
  const inset = 9;
  const gap = 5;
  const cellHeight = (height - inset * 2 - gap * 3) / 4;
  const cells = [0, 1, 2, 3].map((i) => ({
    x: body.x + inset,
    y: body.y + inset + i * (cellHeight + gap),
    width: width - inset * 2,
    height: cellHeight,
    rx: 3,
  }));
  return { body, terminal, cells };
}

export interface DimensionLine {
  line: string;
  ticks: string;
  label: Point;
}

export interface DimensionMarks {
  /** Beside the right edge; its label reads bottom to top. */
  height: DimensionLine;
  /** Under the bottom edge. */
  width: DimensionLine;
}

/** Height and width lines around the body (PhoneIllustration's body spans x 8–192, y 4–396). */
export function dimensionMarks(): DimensionMarks {
  const top = onPhone(8, 4);
  const bottom = onPhone(192, 396);
  const x = 286;
  const y = 446;
  const tickHalf = 8;
  return {
    height: {
      line: `M${x} ${top.y}V${bottom.y}`,
      ticks: `M${x - tickHalf} ${top.y}h${tickHalf * 2}M${x - tickHalf} ${bottom.y}h${tickHalf * 2}`,
      label: { x: 306, y: (top.y + bottom.y) / 2 },
    },
    width: {
      line: `M${top.x} ${y}H${bottom.x}`,
      ticks: `M${top.x} ${y - tickHalf}v${tickHalf * 2}M${bottom.x} ${y - tickHalf}v${tickHalf * 2}`,
      label: { x: (top.x + bottom.x) / 2, y: 468 },
    },
  };
}

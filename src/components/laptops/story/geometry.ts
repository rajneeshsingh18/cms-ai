import { BATTERY_CENTRE, CHIP_CENTRE, LAPTOP_VIEW, SCREEN, SIDE, type Point } from '@/lib/laptops/art';

/**
 * Drawing geometry for the laptop story plate (ADR-021), the laptop
 * counterpart of src/components/phones/story/geometry.ts. Pure and unit-tested.
 *
 * The plate draws in one box of 480 × 380 units. The laptop, LaptopIllustration's
 * 400 × 300 viewBox, sits inside it at (40, 40), which leaves room around the
 * body for the design chapter's dimension lines. Every mark is drawn in these
 * units, so it scales and rotates with the laptop.
 */

export type { Point };

export const DEVICE_BOX = { width: 480, height: 380 } as const;

/** Top-left corner of the laptop drawing inside the device box. */
export const LAPTOP_ORIGIN = { x: 40, y: 40 } as const;

/** The laptop inside the device box, as CSS percentages (for the illustration layers; story.css repeats them). */
export const LAPTOP_INSET = {
  left: (LAPTOP_ORIGIN.x / DEVICE_BOX.width) * 100,
  top: (LAPTOP_ORIGIN.y / DEVICE_BOX.height) * 100,
  width: (LAPTOP_VIEW.width / DEVICE_BOX.width) * 100,
  height: (LAPTOP_VIEW.height / DEVICE_BOX.height) * 100,
} as const;

/** Moves a point in drawing units into device units. */
function onLaptop(x: number, y: number): Point {
  return { x: x + LAPTOP_ORIGIN.x, y: y + LAPTOP_ORIGIN.y };
}

const round1 = (value: number): number => Math.round(value * 10) / 10;
const fmt = (value: number): string => String(round1(value));

/** A short line across `point`, perpendicular to the unit vector (ux, uy). */
function tick(point: Point, ux: number, uy: number, half: number): string {
  return `M${fmt(point.x - uy * half)} ${fmt(point.y + ux * half)}L${fmt(point.x + uy * half)} ${fmt(point.y - ux * half)}`;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
  rx: number;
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
  // Stay clear of the display's rounded corners.
  const from = onLaptop(SCREEN.x + 14, SCREEN.y + 12);
  const to = onLaptop(SCREEN.x + SCREEN.width - 14, SCREEN.y + SCREEN.height - 12);
  const length = Math.hypot(to.x - from.x, to.y - from.y);
  const ux = (to.x - from.x) / length;
  const uy = (to.y - from.y) / length;
  return {
    line: `M${fmt(from.x)} ${fmt(from.y)}L${fmt(to.x)} ${fmt(to.y)}`,
    ticks: `${tick(from, ux, uy, 9)}${tick(to, ux, uy, 9)}`,
    label: { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 },
  };
}

export interface ChipMark {
  outer: Box;
  inner: Box;
  /** Four pins on each side, as one path. */
  pins: string;
}

/** A generic chip outline over the deck, where the processor sits. */
export function chipMark(centre: Point = CHIP_CENTRE, size = 40): ChipMark {
  const c = onLaptop(centre.x, centre.y);
  const half = size / 2;
  const innerHalf = Math.round(size * 0.29);
  const outer = { x: c.x - half, y: c.y - half, width: size, height: size, rx: Math.round(size * 0.16) };
  const inner = { x: c.x - innerHalf, y: c.y - innerHalf, width: innerHalf * 2, height: innerHalf * 2, rx: 4 };
  const step = size / 3.6;
  const offsets = [-1.5, -0.5, 0.5, 1.5].map((k) => k * step);
  const length = Math.round(size * 0.15);
  const pins = offsets
    .map(
      (o) =>
        `M${fmt(c.x + o)} ${fmt(outer.y)}v${-length}` +
        `M${fmt(c.x + o)} ${fmt(outer.y + size)}v${length}` +
        `M${fmt(outer.x)} ${fmt(c.y + o)}h${-length}` +
        `M${fmt(outer.x + size)} ${fmt(c.y + o)}h${length}`,
    )
    .join('');
  return { outer, inner, pins };
}

/** Where the graphics chip is drawn: beside the processor, over the deck's middle. */
export const GPU_CENTRE: Point = { x: 200, y: 231 };

/** A smaller chip outline for the graphics chapter. */
export function gpuMark(): ChipMark {
  return chipMark(GPU_CENTRE, 34);
}

export interface BatteryMark {
  body: Box;
  terminal: Box;
  cells: Box[];
}

/** A flat, wide battery outline over the deck's left half, where laptop cells sit. */
export function batteryMark(): BatteryMark {
  const c = onLaptop(BATTERY_CENTRE.x, BATTERY_CENTRE.y);
  const width = 72;
  const height = 26;
  const body = { x: c.x - width / 2, y: c.y - height / 2, width, height, rx: 5 };
  const terminal = { x: body.x + width, y: c.y - 6, width: 7, height: 12, rx: 2 };
  const inset = 5;
  const gap = 4;
  const cellWidth = (width - inset * 2 - gap * 3) / 4;
  const cells = [0, 1, 2, 3].map((i) => ({
    x: body.x + inset + i * (cellWidth + gap),
    y: body.y + inset,
    width: cellWidth,
    height: height - inset * 2,
    rx: 2,
  }));
  return { body, terminal, cells };
}

export interface DimensionLine {
  line: string;
  ticks: string;
  label: Point;
}

export interface DimensionMarks {
  /** Beside the base's near end in the side view; its label reads bottom to top. */
  thickness: DimensionLine;
  /** Under the base in the side view: front to back. */
  depth: DimensionLine;
}

/** Thickness and depth lines around the side view's base (SIDE.base in LaptopIllustration). */
export function dimensionMarks(): DimensionMarks {
  const base = SIDE.base;
  const left = onLaptop(base.x, base.y);
  const right = onLaptop(base.x + base.width, base.y + base.height);
  const x = left.x - 14;
  const y = right.y + 22;
  const tickHalf = 7;
  return {
    thickness: {
      line: `M${x} ${left.y}V${right.y}`,
      ticks: `M${x - tickHalf} ${left.y}h${tickHalf * 2}M${x - tickHalf} ${right.y}h${tickHalf * 2}`,
      label: { x: x - 16, y: (left.y + right.y) / 2 },
    },
    depth: {
      line: `M${left.x} ${y}H${right.x}`,
      ticks: `M${left.x} ${y - tickHalf}v${tickHalf * 2}M${right.x} ${y - tickHalf}v${tickHalf * 2}`,
      label: { x: (left.x + right.x) / 2, y: y + 20 },
    },
  };
}

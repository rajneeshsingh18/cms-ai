/**
 * The generic laptop's drawing layout, in LaptopIllustration's units (a
 * 400 × 300 viewBox). The SVG drawing, the story plate's overlay marks
 * (src/components/laptops/story/geometry.ts) and the share card read these,
 * so a mark always lands on the part of the drawing it describes. Pure and
 * client-safe (ADR-021).
 */

export interface Point {
  x: number;
  y: number;
}

export interface Box {
  x: number;
  y: number;
  width: number;
  height: number;
  rx: number;
}

export const LAPTOP_VIEW = { width: 400, height: 300 } as const;

/* --------------------------------------------------- front view, lid open */

/** The lid, seen straight on. */
export const LID: Box = { x: 36, y: 8, width: 328, height: 198, rx: 14 };
/** The display inside the lid's bezel. */
export const SCREEN: Box = { x: 46, y: 18, width: 308, height: 178, rx: 6 };
export const WEBCAM = { cx: 200, cy: 13, r: 2.4 } as const;
/** The hinge bar between lid and base. */
export const HINGE: Box = { x: 60, y: 204, width: 280, height: 9, rx: 3 };

/** The base, seen from the front and a little above: a trapezoid, wider at the near edge. */
export const DECK = { top: 213, bottom: 272, topLeft: 44, topRight: 356, bottomLeft: 16, bottomRight: 384 } as const;
/** The base's front edge, below the deck. */
export const LIP_HEIGHT = 8;
export const TRACKPAD = { cx: 200, y: 249, width: 92, height: 19, rx: 4 } as const;

/** The whole front view's body, for dimension lines. */
export const FRONT_BODY = {
  x: DECK.bottomLeft,
  y: LID.y,
  width: DECK.bottomRight - DECK.bottomLeft,
  height: DECK.bottom + LIP_HEIGHT - LID.y,
} as const;

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/** The deck's left and right edges at a depth `y` between its top and bottom. */
export function deckEdges(y: number): { left: number; right: number } {
  const t = Math.min(1, Math.max(0, (y - DECK.top) / (DECK.bottom - DECK.top)));
  return { left: lerp(DECK.topLeft, DECK.bottomLeft, t), right: lerp(DECK.topRight, DECK.bottomRight, t) };
}

/** The deck as an SVG points list. */
export function deckPoints(): string {
  return [
    [DECK.topLeft, DECK.top],
    [DECK.topRight, DECK.top],
    [DECK.bottomRight, DECK.bottom],
    [DECK.bottomLeft, DECK.bottom],
  ]
    .map(([x, y]) => `${x},${y}`)
    .join(' ');
}

const round1 = (value: number): number => Math.round(value * 10) / 10;

/**
 * Every key as one SVG path: three rows of twelve keys and a bottom row with a
 * space bar, each row fitted between the deck's edges at its depth so the
 * keyboard follows the perspective. One path keeps the markup small.
 */
export function keyboardPath(): string {
  const rows = [218, 225, 232, 239];
  const height = 5.4;
  const inset = 30;
  const gap = 1.6;
  const parts: string[] = [];
  rows.forEach((y, rowIndex) => {
    const { left, right } = deckEdges(y + height / 2);
    const start = left + inset + rowIndex * 2;
    const end = right - inset - rowIndex * 2;
    const span = end - start;
    if (rowIndex < 3) {
      const count = 12;
      const width = (span - gap * (count - 1)) / count;
      for (let k = 0; k < count; k += 1) {
        parts.push(`M${round1(start + k * (width + gap))} ${y}h${round1(width)}v${height}h${round1(-width)}z`);
      }
    } else {
      // Two keys, the space bar, two keys.
      const small = (span - gap * 4) / 7;
      const bar = small * 3;
      const widths = [small, small, bar, small, small];
      let x = start;
      for (const width of widths) {
        parts.push(`M${round1(x)} ${y}h${round1(width)}v${height}h${round1(-width)}z`);
        x += width + gap;
      }
    }
  });
  return parts.join('');
}

/** Where the processor sits under the deck, for the story's chip mark. */
export const CHIP_CENTRE: Point = { x: 268, y: 232 };
/** Where the battery sits under the deck, for the story's battery mark. */
export const BATTERY_CENTRE: Point = { x: 128, y: 243 };

/* ----------------------------------------------------------- side view */

/** The profile: the base as a slim slab, the lid open and leaning away from the keyboard. */
export const SIDE = {
  base: { x: 40, y: 236, width: 270, height: 26, rx: 5 } as Box,
  hinge: { x: 300, y: 240 } as Point,
  lid: { length: 196, thickness: 10, rx: 4, tiltDeg: 20 },
  feet: [
    { x: 66, y: 262, width: 30, height: 4 },
    { x: 254, y: 262, width: 30, height: 4 },
  ],
  /** Port openings on the visible side of the base. */
  ports: [
    { x: 58, y: 246, width: 16, height: 6, rx: 3 },
    { x: 82, y: 246, width: 10, height: 6, rx: 3 },
    { x: 100, y: 245, width: 8, height: 8, rx: 4 },
  ] as Box[],
} as const;

/** The lid slab before rotation: stands on the hinge, `transform` leans it away from the keyboard. */
export function sideLid(): Box & { transform: string } {
  const { hinge, lid } = SIDE;
  return {
    x: hinge.x - lid.thickness / 2,
    y: hinge.y - lid.length,
    width: lid.thickness,
    height: lid.length,
    rx: lid.rx,
    transform: `rotate(${lid.tiltDeg} ${hinge.x} ${hinge.y})`,
  };
}

/** The far corner of the open lid, in drawing units (after the tilt). */
export function sideLidTop(): Point {
  const { hinge, lid } = SIDE;
  const angle = (lid.tiltDeg * Math.PI) / 180;
  return { x: round1(hinge.x + lid.length * Math.sin(angle)), y: round1(hinge.y - lid.length * Math.cos(angle)) };
}

/**
 * A screen size for the drawing: the real lid of a 13-inch laptop is narrower
 * than a 16-inch one, but the drawing keeps one outline so cards and stories
 * line up; the size is drawn as a label instead. Clamped to the sizes sold.
 */
export function clampScreenInches(value: number | null | undefined): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null;
  return Math.min(21, Math.max(10, value));
}

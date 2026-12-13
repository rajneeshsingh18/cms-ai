import { formatCountup } from '@/components/phones/motion/Countup';
import {
  buildSpecTable,
  formatNumber,
  mainCamera,
  priceRange,
  rearCameras,
  subScoreList,
  type SpecRow,
} from '@/lib/phones/format';
import {
  CAMERA_ROLE_LABELS,
  type CameraSpec,
  type PhoneDetail,
  type PhoneSpecs,
  type StoreLink,
} from '@/lib/phones/types';

/**
 * Pure helpers for the phone page (/phones/[slug]): layout decisions and
 * display strings derived from the admin's data. No React and no I/O, so they
 * are unit tested (tests/unit/phones-page.test.ts). Tailwind class names
 * appear here in full so the phone stylesheet generates them.
 */

/* ------------------------------------------------------------------ name */

export interface NameParts {
  /** The brand as spelled at the start of the name, or null when the name does not start with it. */
  brand: string | null;
  /** The rest of the name: the poster's giant line. */
  model: string;
}

/** "Samsung Galaxy S23 Ultra" → brand "Samsung", model "Galaxy S23 Ultra". The H1 still reads as the full name. */
export function nameParts(name: string, brand: string): NameParts {
  const b = brand.trim();
  const full = name.trim();
  if (b && full.toLowerCase().startsWith(`${b.toLowerCase()} `)) {
    const model = full.slice(b.length).trim();
    if (model) return { brand: full.slice(0, b.length), model };
  }
  return { brand: null, model: full };
}

function longestWord(text: string): number {
  return Math.max(1, ...text.split(/\s+/).map((word) => word.length));
}

/*
 * Advance widths of Archivo at 72 % width, extra-bold, in em. Deliberately
 * generous, so a word that is estimated to fit always does.
 */
const LOWER_AVERAGE_EM = 0.46;
const LOWER_WIDEST_EM = 0.56;
const UPPER_AVERAGE_EM = 0.52;
const UPPER_WIDEST_EM = 0.62;
/** The narrowest copy column the poster meets: a 320 px screen less its gutters, in rem. */
const NARROWEST_REM = 18;

const floorTo = (value: number, step: number): number => Math.floor(value / step) * step;

/**
 * Font size of the poster's model line, as a CSS clamp() in container-query
 * units of the copy column (a size container). The longest word always fits
 * on one line, the name takes at most about three lines on a phone and two
 * on the desktop column (about 36rem), and short names go huge, up to 10rem
 * so the band below still shows in a desktop's first screen.
 */
export function nameFontSize(model: string): string {
  const text = model.trim() || 'x';
  const longest = longestWord(text);
  const byWord = 100 / (LOWER_WIDEST_EM * longest);
  const byLines = 300 / (LOWER_AVERAGE_EM * text.length);
  const fluid = floorTo(Math.min(34, byWord, byLines), 0.5);
  const max = floorTo(Math.min(10, (2 * 36) / (LOWER_AVERAGE_EM * text.length)), 0.25);
  const min = floorTo(Math.min(3.5, max, NARROWEST_REM / (LOWER_WIDEST_EM * longest)), 0.25);
  return `clamp(${min}rem, ${fluid}cqi, ${max}rem)`;
}

/**
 * Font size of the diagonal band's text (set in capitals), in container-query
 * units of the band: every word fits on one line, at most two lines.
 */
export function bandFontSize(text: string): string {
  const value = text.trim() || 'x';
  const byWord = 100 / (UPPER_WIDEST_EM * longestWord(value));
  const byLines = 200 / (UPPER_AVERAGE_EM * value.length);
  const fluid = floorTo(Math.min(16, byWord, byLines), 0.5);
  return `clamp(1.75rem, ${fluid}cqi, 6.5rem)`;
}

/* --------------------------------------------------------------- bubbles */

export interface CameraBubble {
  key: string;
  /** "200", "12.5": formatted like the rest of the page. */
  megapixels: string;
  /** "Wide", "Telephoto 3x", "Periscope 10x". */
  label: string;
  /** The main camera: drawn larger and first. */
  primary: boolean;
}

function bubbleLabel(camera: CameraSpec): string {
  // "Periscope telephoto 10x" does not fit a bubble; the zoom says the rest.
  const role = camera.role === 'periscope' ? 'Periscope' : CAMERA_ROLE_LABELS[camera.role];
  return camera.zoom && (camera.role === 'telephoto' || camera.role === 'periscope') ? `${role} ${camera.zoom}` : role;
}

/** One bubble per rear camera: the main camera first, then the admin's order. */
export function cameraBubbles(specs: PhoneSpecs): CameraBubble[] {
  const rear = rearCameras(specs);
  const main = mainCamera(specs);
  const ordered = main ? [main, ...rear.filter((camera) => camera !== main)] : rear;
  return ordered.map((camera, index) => ({
    key: `${index}-${camera.role}-${camera.megapixels}`,
    megapixels: formatNumber(camera.megapixels),
    label: bubbleLabel(camera),
    primary: index === 0,
  }));
}

export interface BubbleTier {
  /** Two columns instead of one. */
  grid: boolean;
  primary: string;
  secondary: string;
  primaryNumber: string;
  secondaryNumber: string;
}

/**
 * Bubble sizes in container-query units of the poster's stage, so the
 * cluster scales with it. More cameras, smaller bubbles; six or more go into
 * two columns so the cluster stays about as tall as the phones.
 */
const BUBBLE_TIERS = {
  roomy: {
    grid: false,
    primary: 'size-[27cqi]',
    secondary: 'size-[22cqi]',
    primaryNumber: 'text-[length:10cqi]',
    secondaryNumber: 'text-[length:8cqi]',
  },
  standard: {
    grid: false,
    primary: 'size-[24cqi]',
    secondary: 'size-[19cqi]',
    primaryNumber: 'text-[length:9cqi]',
    secondaryNumber: 'text-[length:7cqi]',
  },
  compact: {
    grid: true,
    primary: 'size-[21cqi]',
    secondary: 'size-[16cqi]',
    primaryNumber: 'text-[length:8cqi]',
    secondaryNumber: 'text-[length:6cqi]',
  },
} as const satisfies Record<string, BubbleTier>;

export function bubbleTier(count: number): BubbleTier {
  if (count <= 3) return BUBBLE_TIERS.roomy;
  if (count <= 5) return BUBBLE_TIERS.standard;
  return BUBBLE_TIERS.compact;
}

/* ----------------------------------------------------------------- price */

export interface HeroPrice {
  amount: number;
  /** What the "from" price is, so the poster never passes a launch price off as today's. */
  label: 'Launch price' | 'Lowest store price' | 'Price';
}

export function heroPrice(phone: Pick<PhoneDetail, 'priceFrom' | 'variants' | 'stores'>): HeroPrice | null {
  const amount = phone.priceFrom;
  if (amount === null || !(amount > 0)) return null;
  if (priceRange(phone.variants)?.min === amount) return { amount, label: 'Launch price' };
  if (phone.stores.some((store) => store.price === amount)) return { amount, label: 'Lowest store price' };
  return { amount, label: 'Price' };
}

/** Cheapest store first; stores without a price keep their order, at the end. */
export function sortStores(stores: readonly StoreLink[]): StoreLink[] {
  const key = (store: StoreLink): number =>
    typeof store.price === 'number' && store.price > 0 ? store.price : Number.POSITIVE_INFINITY;
  return stores
    .map((store, index) => ({ store, index }))
    .sort((a, b) => key(a.store) - key(b.store) || a.index - b.index)
    .map(({ store }) => store);
}

/* ----------------------------------------------------------------- dates */

const DAY_MS = 24 * 60 * 60 * 1000;

/** An "Updated" date is worth showing only when the edit came more than a day after publishing (as on articles). */
export function wasUpdated(publishedIso: string, updatedIso: string): boolean {
  return Date.parse(updatedIso) - Date.parse(publishedIso) > DAY_MS;
}

/* --------------------------------------------------------------- ratings */

/** Star geometry shared with Stars.tsx: five 24-unit cells, each star 19.04 units wide and centred in its cell. */
export const STAR_CELL = 24;
const STAR_INSET = 2.48;
const STAR_WIDTH = 19.04;

/**
 * How much of a five-star row to fill for an average (0–5), as a percentage
 * of the row's width. The fill follows the star shapes rather than the cells,
 * so 4.5 fills exactly half of the fifth star.
 */
export function starClipPercent(value: number): number {
  const v = Math.min(5, Math.max(0, Number.isFinite(value) ? value : 0));
  const whole = Math.floor(v);
  if (whole >= 5) return 100;
  const fraction = v - whole;
  const x = whole * STAR_CELL + (fraction > 0 ? STAR_INSET + fraction * STAR_WIDTH : 0);
  return Math.round((x / (5 * STAR_CELL)) * 10000) / 100;
}

/** "1 reader rating", "1,204 reader ratings" */
export function ratingCountLabel(count: number): string {
  return `${formatNumber(count)} reader rating${count === 1 ? '' : 's'}`;
}

/** stroke-dashoffset of the score ring (pathLength 1): a score of 8.8 leaves 0.12 of the ring undrawn. */
export function ringOffset(score: number): number {
  const fraction = Math.min(1, Math.max(0, Number.isFinite(score) ? score / 10 : 0));
  return Math.round((1 - fraction) * 1000) / 1000;
}

/** Inline style of a data-grow bar (motion contract: scaleX with origin left, not Tailwind's scale-x-*). */
export function growStyle(value: number, max: number): { transform: string; transformOrigin: string } {
  const fraction = max > 0 && Number.isFinite(value) ? Math.min(1, Math.max(0, value / max)) : 0;
  return { transform: `scaleX(${Math.round(fraction * 1000) / 1000})`, transformOrigin: 'left' };
}

/* ------------------------------------------------------------- key specs */

export interface CountupParts {
  value: number;
  decimals: number;
  /** Everything after the number: " mAh", '"', "". */
  suffix: string;
}

const LEADING_NUMBER = /^(\d{1,3}(?:,\d{2,3})+|\d+)(?:\.(\d+))?/;

/**
 * Splits a key-spec value such as "5,000 mAh" or '6.8"' into a number that
 * <Countup> can animate and the text after it. Returns null for text
 * ("Snapdragon 8 Gen 2"), for values with more numbers ("8/12 GB"), and for
 * any number <Countup> would print differently from the server's string, so
 * the page never shows two versions of one value.
 */
export function countupParts(value: string): CountupParts | null {
  const match = LEADING_NUMBER.exec(value);
  if (!match) return null;
  const [text, whole = '', fraction = ''] = match;
  const suffix = value.slice(text.length);
  if (/\d/.test(suffix)) return null;
  const number = Number(`${whole.replace(/,/g, '')}${fraction ? `.${fraction}` : ''}`);
  if (!Number.isFinite(number)) return null;
  const decimals = fraction.length;
  if (formatCountup(number, decimals) !== text) return null;
  return { value: number, decimals, suffix };
}

/** Key-spec values step down with length: figures ("5,000 mAh") get the largest size, long names less. */
const VALUE_SIZES: readonly (readonly [number, string])[] = [
  [9, 'text-[2.75rem] sm:text-5xl lg:text-6xl'],
  [13, 'text-[2.125rem] sm:text-[2.5rem] lg:text-5xl'],
  [20, 'text-[1.625rem] sm:text-3xl lg:text-4xl'],
];
const VALUE_SIZE_LONGEST = 'text-xl sm:text-2xl lg:text-[1.75rem]';

export function valueSizeClass(value: string): string {
  const length = value.trim().length;
  for (const [maxLength, className] of VALUE_SIZES) {
    if (length <= maxLength) return className;
  }
  return VALUE_SIZE_LONGEST;
}

/**
 * Column span for the last tile of the ruled key-spec grid (2 columns, 3 from
 * `sm`), so a short last row is filled instead of leaving an empty cell.
 */
export function lastTileSpan(count: number): string {
  const classes: string[] = [];
  const oddInTwo = count % 2 === 1;
  if (oddInTwo) classes.push('col-span-2');
  const leftInThree = count % 3;
  if (leftInThree === 1) classes.push('sm:col-span-3');
  else if (leftInThree === 2) classes.push('sm:col-span-2');
  else if (oddInTwo) classes.push('sm:col-span-1');
  return classes.join(' ');
}

/* ---------------------------------------------------------------- design */

/** Build facts (dimensions, weight, materials, IP rating and the admin's own design rows), worded as in the spec table. */
export function designFacts(specs: PhoneSpecs): SpecRow[] {
  return (
    buildSpecTable({ specs, variants: [], colors: [], launchDate: null }).find((group) => group.id === 'design')
      ?.rows ?? []
  );
}

/** Short facts ("234 g", "IP68") read as figures; long ones ("Glass front and back…") as text. */
export function factValueClass(value: string): string {
  return value.trim().length <= 22
    ? 'font-condensed text-[1.625rem] leading-tight font-bold tracking-tight tabular-nums'
    : 'text-base leading-snug font-medium text-pretty';
}

/* ---------------------------------------------------------------- review */

/** The review section shows when the editor wrote anything at all, not only a score or a verdict. */
export function hasReview(
  phone: Pick<PhoneDetail, 'score' | 'verdict' | 'pros' | 'cons' | 'reviewHtml' | 'subScores'>,
): boolean {
  return (
    phone.score !== null ||
    Boolean(phone.verdict?.trim()) ||
    phone.pros.length > 0 ||
    phone.cons.length > 0 ||
    phone.reviewHtml.trim() !== '' ||
    subScoreList(phone.subScores).length > 0
  );
}

/**
 * Moves every heading in the review body down one level (h2 → h3 … h5 → h6),
 * so its sections nest under the page's "review" h2 instead of competing with
 * the page's own h2s. The HTML is already sanitised; only tag names change.
 */
export function demoteHeadings(html: string): string {
  return html.replace(
    /<(\/?)h([1-5])(?=[\s/>])/gi,
    (_match, slash: string, level: string) => `<${slash}h${Number(level) + 1}`,
  );
}

/* ------------------------------------------------------------ navigation */

export interface SectionNavItem {
  /** The section's element id (the anchor). */
  id: string;
  label: string;
}

export interface SectionFlags {
  specs: boolean;
  review: boolean;
  questions: boolean;
}

/**
 * Links for the sticky in-page nav, in page order (a scroll spy needs page
 * order). Overview, Prices and Ratings always exist: the prices and
 * reader-review sections have empty states. The others only when present.
 */
export function sectionNavItems(flags: SectionFlags): SectionNavItem[] {
  return [
    { id: 'overview', label: 'Overview' },
    { id: 'prices', label: 'Prices' },
    ...(flags.specs ? [{ id: 'specs', label: 'Specs' }] : []),
    ...(flags.review ? [{ id: 'review', label: 'Review' }] : []),
    { id: 'reader-reviews', label: 'Ratings' },
    ...(flags.questions ? [{ id: 'questions', label: 'Questions' }] : []),
  ];
}

import {
  cameraDetail,
  cameraName,
  formatMeasure,
  formatMegapixels,
  formatNumber,
  formatStorage,
  frontCameras,
  ipRating,
  ipWords,
  mainCamera,
  pixelDensity,
  rearCameras,
} from '@/lib/phones/format';
import type { PhoneDetail } from '@/lib/phones/types';
import { cameraZoom, drawnLensCount } from './geometry';

/**
 * The scroll story's chapters (ADR-018), derived only from the admin's spec
 * sheet: every number, title and fact below is a field value or a fixed
 * label, never an adjective or a claim about real-world performance. Numbers
 * print as on the spec table (src/lib/phones/format.ts): measurements with up
 * to two decimals, everything else with one. Pure and unit-tested;
 * PhoneStory renders the result.
 */

export const STORY_CHAPTER_IDS = ['display', 'performance', 'cameras', 'battery', 'design'] as const;
export type StoryChapterId = (typeof STORY_CHAPTER_IDS)[number];

/** With fewer chapters there is no story to tell: storyChapters() returns none. */
export const MIN_STORY_CHAPTERS = 2;

/** The inch mark, set at full size right after the number (6.8"). */
export const INCH_MARK = '"';

export interface StoryStatPart {
  /** Target for <Countup>, or null for a part shown as text (a chipset name). */
  value: number | null;
  /** Decimal places for <Countup>: as many as `text` shows (0–2), so both print the same digits. */
  decimals: number;
  /** What the server renders: the formatted number, or the text itself. */
  text: string;
  /** Unit after a number ('"', 'Hz', 'MP', 'mAh', 'g', 'mm'); empty for text parts. */
  unit: string;
}

export interface StoryStat {
  /** One or two parts, shown side by side ("6.8" · 120 Hz"). */
  parts: StoryStatPart[];
  /** The stat in words for screen readers ("6.8-inch screen, up to 120 Hz"). */
  label: string;
}

export interface StoryFact {
  label: string;
  value: string;
}

/** Which layer the plate shows: a side of the drawn phone, or the admin's photo. */
export type StoryView = 'front' | 'back' | 'photo';

/** Where the plate's phone sits while a chapter is active: degrees, a scale factor, and % of the device box. */
export interface StoryPlate {
  view: StoryView;
  rotate: number;
  scale: number;
  x: number;
  y: number;
}

/** What is drawn over the illustration for a chapter. */
export type StoryMark =
  | { kind: 'diagonal'; label: string }
  | { kind: 'chip' }
  | { kind: 'lenses'; count: number }
  | { kind: 'battery' }
  | { kind: 'dimensions'; height: string | null; width: string | null };

export interface StoryChapter {
  id: StoryChapterId;
  /** Small label above the title: "Display". */
  kicker: string;
  /** One line built from the specs: "Dynamic AMOLED 2X, 3088 × 1440". */
  title: string;
  /** The giant number. */
  stat: StoryStat;
  /** Supporting rows; may be empty. */
  facts: StoryFact[];
  plate: StoryPlate;
  /** Null when the plate shows a photo (marks are drawn for the illustration's outline). */
  mark: StoryMark | null;
}

export type StoryPhone = Pick<PhoneDetail, 'specs' | 'variants' | 'colors' | 'imageUrl' | 'rearLensCount'>;

const positive = (value: number | undefined): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;

const filled = (value: string | undefined | null): string | null => {
  const text = value?.trim();
  return text ? text : null;
};

/** Decimal places a formatted number shows (en-IN): "6.82" → 2, "6.8" → 1, "5,000" → 0. */
export function countupDecimals(text: string): number {
  return text.split('.')[1]?.length ?? 0;
}

/** A number for <Countup>. Screen size and dimensions pass formatMeasure(). */
function numberPart(value: number, unit: string, format: (value: number) => string = formatNumber): StoryStatPart {
  const text = format(value);
  return { value, decimals: countupDecimals(text), text, unit };
}

function textPart(text: string): StoryStatPart {
  return { value: null, decimals: 0, text, unit: '' };
}

function joinWords(items: readonly string[]): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

const capitalise = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** Gentle moves for a photo: its camera module position is unknown, so no zoom and no marks. */
const PHOTO_PLATES: Record<StoryChapterId, StoryPlate> = {
  display: { view: 'photo', rotate: 0, scale: 1, x: 0, y: 0 },
  performance: { view: 'photo', rotate: -3, scale: 1.04, x: 0, y: 0 },
  cameras: { view: 'photo', rotate: 3, scale: 1.1, x: 0, y: 0 },
  battery: { view: 'photo', rotate: -2, scale: 0.98, x: 0, y: 0 },
  design: { view: 'photo', rotate: 0, scale: 0.94, x: 0, y: 0 },
};

function displayChapter(phone: StoryPhone, photo: boolean): StoryChapter | null {
  const d = phone.specs.display ?? {};
  const size = positive(d.sizeInches);
  const hz = positive(d.refreshRate);
  if (size === null && hz === null) return null;

  const parts: StoryStatPart[] = [];
  const spoken: string[] = [];
  if (size !== null) {
    parts.push(numberPart(size, INCH_MARK, formatMeasure));
    spoken.push(`${formatMeasure(size)}-inch screen`);
  }
  if (hz !== null) {
    parts.push(numberPart(hz, 'Hz'));
    spoken.push(`up to ${formatNumber(hz)} Hz`);
  }

  const type = filled(d.type);
  const resolution = filled(d.resolution);
  let title: string;
  if (type && resolution) title = `${type}, ${resolution}`;
  else if (type) title = type;
  else if (resolution) title = `${resolution} resolution`;
  else if (size !== null && hz !== null) title = 'Screen size and refresh rate';
  else title = size !== null ? 'Screen size' : 'Refresh rate';

  const facts: StoryFact[] = [];
  const ppi = pixelDensity(size ?? undefined, resolution ?? undefined);
  if (ppi) facts.push({ label: 'Pixel density', value: `${formatNumber(ppi)} ppi` });
  const nits = positive(d.peakBrightness);
  if (nits !== null) facts.push({ label: 'Peak brightness', value: `${formatNumber(nits)} nits` });
  const protection = filled(d.protection);
  if (protection) facts.push({ label: 'Protection', value: protection });

  return {
    id: 'display',
    kicker: 'Display',
    title,
    stat: { parts, label: capitalise(spoken.join(', ')) },
    facts,
    plate: photo ? PHOTO_PLATES.display : { view: 'front', rotate: 0, scale: 1, x: 0, y: 0 },
    mark: photo || size === null ? null : { kind: 'diagonal', label: `${formatMeasure(size)}${INCH_MARK}` },
  };
}

function performanceChapter(phone: StoryPhone, photo: boolean): StoryChapter | null {
  const p = phone.specs.performance ?? {};
  const chipset = filled(p.chipset);
  if (!chipset) return null;
  const process = filled(p.process);
  const cpu = filled(p.cpu);
  const gpu = filled(p.gpu);

  let title = 'Chipset';
  if (process) title = `Built on a ${process} process`;
  else if (gpu) title = `${gpu} graphics`;

  const facts: StoryFact[] = [];
  if (cpu) facts.push({ label: 'CPU', value: cpu });
  if (gpu && process) facts.push({ label: 'GPU', value: gpu });
  const rams = [...new Set(phone.variants.map((v) => v.ramGb).filter((n) => n > 0))].sort((a, b) => a - b);
  if (rams.length > 0) facts.push({ label: 'RAM', value: `${rams.map(formatNumber).join(' / ')} GB` });
  const storages = [...new Set(phone.variants.map((v) => v.storageGb).filter((n) => n > 0))].sort((a, b) => a - b);
  if (storages.length > 0) facts.push({ label: 'Storage', value: storages.map(formatStorage).join(' / ') });

  return {
    id: 'performance',
    kicker: 'Performance',
    title,
    stat: { parts: [textPart(chipset)], label: `Chipset: ${chipset}` },
    facts,
    plate: photo ? PHOTO_PLATES.performance : { view: 'front', rotate: -4, scale: 1.06, x: 0, y: -1 },
    mark: photo ? null : { kind: 'chip' },
  };
}

function camerasChapter(phone: StoryPhone, photo: boolean): StoryChapter | null {
  const rear = rearCameras(phone.specs).filter((c) => positive(c.megapixels) !== null);
  const front = frontCameras(phone.specs).filter((c) => positive(c.megapixels) !== null);
  const main = mainCamera({ cameras: rear });
  const lead = main ?? front[0];
  if (!lead) return null;

  const count = (n: number, side: string): string => (n === 1 ? `One ${side} camera` : `${n} ${side} cameras`);
  let title: string;
  if (main) {
    title = count(rear.length, 'rear');
    if (front[0]) title += ` and a ${formatMegapixels(front[0].megapixels)} front camera`;
  } else {
    title = count(front.length, 'front');
  }

  const facts: StoryFact[] = [
    ...rear.map((camera) => ({ label: cameraName(camera), value: cameraDetail(camera) })),
    ...front.map((camera) => ({ label: 'Front', value: cameraDetail(camera) })),
  ];
  const video = phone.specs.video ?? {};
  const rearVideo = filled(video.rear);
  const frontVideo = filled(video.front);
  if (rearVideo) facts.push({ label: 'Rear video', value: rearVideo });
  if (frontVideo) facts.push({ label: 'Front video', value: frontVideo });

  const lenses = drawnLensCount(phone.rearLensCount);
  let plate: StoryPlate;
  if (photo) plate = PHOTO_PLATES.cameras;
  else if (lenses > 0) plate = { view: 'back', ...cameraZoom(lenses) };
  else plate = { view: 'front', rotate: 3, scale: 1.04, x: 0, y: 0 };

  return {
    id: 'cameras',
    kicker: 'Cameras',
    title,
    stat: {
      parts: [numberPart(lead.megapixels, 'MP')],
      // mainCamera() falls back to the first rear camera, which is "main" only if the admin said so.
      label: `${formatMegapixels(lead.megapixels)} ${main ? (main.role === 'main' ? 'main' : 'rear') : 'front'} camera`,
    },
    facts,
    plate,
    mark: photo || lenses === 0 ? null : { kind: 'lenses', count: lenses },
  };
}

function batteryChapter(phone: StoryPhone, photo: boolean): StoryChapter | null {
  const b = phone.specs.battery ?? {};
  const mah = positive(b.capacityMah);
  const wired = positive(b.wiredW);
  const wireless = positive(b.wirelessW);
  const reverse = positive(b.reverseW);
  if (mah === null && wired === null) return null;

  const facts: StoryFact[] = [];
  let stat: StoryStat;
  let title: string;
  if (mah !== null) {
    stat = { parts: [numberPart(mah, 'mAh')], label: `${formatNumber(mah)} mAh battery` };
    const charging = [
      wired !== null ? `${formatNumber(wired)} W wired` : '',
      wireless !== null ? `${formatNumber(wireless)} W wireless` : '',
    ].filter(Boolean);
    title = charging.length > 0 ? `${joinWords(charging)} charging` : 'Battery capacity';
  } else {
    const watts = wired as number;
    stat = { parts: [numberPart(watts, 'W')], label: `${formatNumber(watts)} W wired charging` };
    title = 'Wired charging';
    if (wireless !== null) facts.push({ label: 'Wireless charging', value: `${formatNumber(wireless)} W` });
  }
  if (reverse !== null) facts.push({ label: 'Reverse wireless', value: `${formatNumber(reverse)} W` });

  return {
    id: 'battery',
    kicker: 'Battery',
    title,
    stat,
    facts,
    plate: photo ? PHOTO_PLATES.battery : { view: 'front', rotate: -3, scale: 0.98, x: 0, y: 0 },
    mark: photo ? null : { kind: 'battery' },
  };
}

function designChapter(phone: StoryPhone, photo: boolean): StoryChapter | null {
  const build = phone.specs.build ?? {};
  const weight = positive(build.weightG);
  const thickness = positive(build.thicknessMm);
  const height = positive(build.heightMm);
  const width = positive(build.widthMm);
  // The code alone ("IP68"): the admin's full text stays in the spec table.
  const ip = ipRating(build.ipRating);
  const ipText = ip ? ipWords(ip) : null;
  const materials = filled(build.materials);
  // The IP rating is the stat only when there is no weight or thickness.
  const ipIsStat = weight === null && thickness === null;

  let stat: StoryStat;
  if (!ipIsStat) {
    const parts: StoryStatPart[] = [];
    const spoken: string[] = [];
    if (weight !== null) {
      parts.push(numberPart(weight, 'g'));
      spoken.push(`${formatNumber(weight)} grams`);
    }
    if (thickness !== null) {
      parts.push(numberPart(thickness, 'mm', formatMeasure));
      spoken.push(`${formatMeasure(thickness)} mm thick`);
    }
    stat = { parts, label: capitalise(spoken.join(', ')) };
  } else if (ip) {
    stat = { parts: [textPart(ip.code)], label: `${ip.code} rating` };
  } else {
    return null;
  }

  const dimensions =
    height !== null && width !== null
      ? [height, width, ...(thickness !== null ? [thickness] : [])].map(formatMeasure).join(' × ') + ' mm'
      : null;

  // The title takes the first of: the IP rating (unless it is the stat), the materials, the dimensions,
  // then what the stat's IP code rates. A code is worded only as far as its digits go: "IPX8 water resistance".
  let title: string;
  if (ip && !ipIsStat) title = `${ip.code} ${ipText ?? 'rating'}`;
  else if (materials) title = materials;
  else if (dimensions) title = dimensions;
  else if (ip) title = ipText ? capitalise(ipText) : 'IP rating';
  else title = 'Size and weight';

  const facts: StoryFact[] = [];
  if (dimensions && title !== dimensions) facts.push({ label: 'Dimensions', value: dimensions });
  if (materials && title !== materials) facts.push({ label: 'Materials', value: materials });
  const colours = phone.colors.map((c) => c.name.trim()).filter(Boolean);
  if (colours.length > 0) facts.push({ label: colours.length === 1 ? 'Colour' : 'Colours', value: colours.join(', ') });

  const mm = (value: number | null): string | null => (value === null ? null : `${formatMeasure(value)} mm`);
  return {
    id: 'design',
    kicker: 'Design',
    title,
    stat,
    facts,
    plate: photo ? PHOTO_PLATES.design : { view: 'back', rotate: 0, scale: 0.94, x: 0, y: -1 },
    mark:
      photo || (height === null && width === null)
        ? null
        : { kind: 'dimensions', height: mm(height), width: mm(width) },
  };
}

/**
 * The story's chapters in reading order: display, performance, cameras,
 * battery, design. A chapter without its headline data is left out, and the
 * whole story is empty when fewer than MIN_STORY_CHAPTERS remain.
 */
export function storyChapters(phone: StoryPhone): StoryChapter[] {
  const photo = Boolean(filled(phone.imageUrl));
  const chapters = [
    displayChapter(phone, photo),
    performanceChapter(phone, photo),
    camerasChapter(phone, photo),
    batteryChapter(phone, photo),
    designChapter(phone, photo),
  ].filter((chapter): chapter is StoryChapter => chapter !== null);
  return chapters.length >= MIN_STORY_CHAPTERS ? chapters : [];
}

/** The section heading: "Samsung Galaxy S23 Ultra in numbers". */
export function storyHeading(name: string): string {
  return `${name} in numbers`;
}

/** "Display, performance, cameras and battery: what the spec sheet says, one chapter at a time." */
export function storyIntro(chapters: readonly Pick<StoryChapter, 'kicker'>[]): string {
  const topics = joinWords(chapters.map((chapter) => chapter.kicker.toLowerCase()));
  return `${capitalise(topics)}: what the spec sheet says, one chapter at a time.`;
}

/** "01", "02"… for the chapter markers. */
export function chapterNumber(index: number): string {
  return String(index + 1).padStart(2, '0');
}

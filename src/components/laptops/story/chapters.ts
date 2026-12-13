import {
  INCH_MARK,
  countupDecimals,
  type StoryFact,
  type StoryStat,
  type StoryStatPart,
} from '@/components/phones/story/chapters';
import { capitalise, joinWords } from '@/lib/devices/format';
import {
  formatMeasure,
  formatNumber,
  formatStorage,
  formatWh,
  isDiscreteGpu,
  shortCpuName,
  shortGpuName,
} from '@/lib/laptops/format';
import { pixelDensity } from '@/lib/phones/format';
import type { LaptopDetail } from '@/lib/laptops/types';

/**
 * The laptop story's chapters (ADR-021), derived only from the admin's spec
 * sheet: every number, title and fact below is a field value or a fixed
 * label, never an adjective or a claim about real-world performance. Numbers
 * print as on the spec table. Pure and unit-tested; LaptopStory renders them.
 */

export { INCH_MARK, chapterNumber, countupDecimals } from '@/components/phones/story/chapters';
export type { StoryFact, StoryStat, StoryStatPart } from '@/components/phones/story/chapters';

export const LAPTOP_STORY_CHAPTER_IDS = ['display', 'processor', 'graphics', 'battery', 'design'] as const;
export type LaptopStoryChapterId = (typeof LAPTOP_STORY_CHAPTER_IDS)[number];

/** With fewer chapters there is no story to tell: laptopStoryChapters() returns none. */
export const MIN_STORY_CHAPTERS = 2;

/** Which layer the plate shows: the open laptop from the front, its profile, or the admin's photo. */
export type LaptopStoryView = 'front' | 'side' | 'photo';

/** Where the plate's laptop sits while a chapter is active: degrees, a scale factor, and % of the device box. */
export interface LaptopStoryPlate {
  view: LaptopStoryView;
  rotate: number;
  scale: number;
  x: number;
  y: number;
}

/** What is drawn over the illustration for a chapter. */
export type LaptopStoryMark =
  | { kind: 'diagonal'; label: string }
  | { kind: 'chip' }
  | { kind: 'gpu' }
  | { kind: 'battery' }
  | { kind: 'dimensions'; thickness: string | null; depth: string | null };

export interface LaptopStoryChapter {
  id: LaptopStoryChapterId;
  kicker: string;
  title: string;
  stat: StoryStat;
  facts: StoryFact[];
  plate: LaptopStoryPlate;
  /** Null when the plate shows a photo (marks are drawn for the illustration's outline). */
  mark: LaptopStoryMark | null;
}

export type StoryLaptop = Pick<LaptopDetail, 'specs' | 'variants' | 'colors' | 'imageUrl' | 'brand'>;

const positive = (value: number | undefined): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null;

const filled = (value: string | undefined | null): string | null => {
  const text = value?.trim();
  return text ? text : null;
};

function numberPart(value: number, unit: string, format: (value: number) => string = formatNumber): StoryStatPart {
  const text = format(value);
  return { value, decimals: countupDecimals(text), text, unit };
}

function textPart(text: string): StoryStatPart {
  return { value: null, decimals: 0, text, unit: '' };
}

/** Gentle moves for a photo: its layout is unknown, so no zoom and no marks. */
const PHOTO_PLATES: Record<LaptopStoryChapterId, LaptopStoryPlate> = {
  display: { view: 'photo', rotate: 0, scale: 1, x: 0, y: 0 },
  processor: { view: 'photo', rotate: -2, scale: 1.04, x: 0, y: 0 },
  graphics: { view: 'photo', rotate: 2, scale: 1.06, x: 0, y: 0 },
  battery: { view: 'photo', rotate: -2, scale: 1.02, x: 0, y: 0 },
  design: { view: 'photo', rotate: 0, scale: 0.94, x: 0, y: 0 },
};

/** Zoomed on the deck, where the chips and the battery sit: a little larger and moved up. */
const DECK_ZOOM = { scale: 1.18, y: -14 } as const;

function displayChapter(laptop: StoryLaptop, photo: boolean): LaptopStoryChapter | null {
  const d = laptop.specs.display ?? {};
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
  const gamut = filled(d.colorGamut);
  if (gamut) facts.push({ label: 'Colour gamut', value: gamut });
  const aspect = filled(d.aspectRatio);
  if (aspect) facts.push({ label: 'Aspect ratio', value: aspect });
  if (d.touch !== undefined) facts.push({ label: 'Touchscreen', value: d.touch ? 'Yes' : 'No' });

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

function processorChapter(laptop: StoryLaptop, photo: boolean): LaptopStoryChapter | null {
  const p = laptop.specs.processor ?? {};
  const name = filled(p.name);
  if (!name) return null;
  const cores = filled(p.cores);
  const process = filled(p.process);
  const boost = positive(p.boostGhz);
  const npu = positive(p.npuTops);

  let title = 'Processor';
  if (cores) title = cores;
  else if (process) title = `Built on a ${process} process`;

  const facts: StoryFact[] = [];
  if (boost !== null) facts.push({ label: 'Boost clock', value: `${formatMeasure(boost)} GHz` });
  if (process && cores) facts.push({ label: 'Process', value: process });
  if (npu !== null) facts.push({ label: 'NPU', value: `${formatNumber(npu)} TOPS` });
  const rams = [...new Set(laptop.variants.map((v) => v.ramGb).filter((n) => n > 0))].sort((a, b) => a - b);
  if (rams.length > 0) facts.push({ label: 'RAM', value: `${rams.map(formatNumber).join(' / ')} GB` });
  const storages = [...new Set(laptop.variants.map((v) => v.storageGb).filter((n) => n > 0))].sort((a, b) => a - b);
  if (storages.length > 0) facts.push({ label: 'Storage', value: storages.map(formatStorage).join(' / ') });

  return {
    id: 'processor',
    kicker: 'Processor',
    title,
    stat: { parts: [textPart(shortCpuName(name))], label: `Processor: ${name}` },
    facts,
    plate: photo ? PHOTO_PLATES.processor : { view: 'front', rotate: -3, x: -6, ...DECK_ZOOM },
    mark: photo ? null : { kind: 'chip' },
  };
}

function graphicsChapter(laptop: StoryLaptop, photo: boolean): LaptopStoryChapter | null {
  const g = laptop.specs.graphics ?? {};
  const name = filled(g.name);
  if (!name) return null;
  const discrete = isDiscreteGpu(laptop.specs);
  const memory = positive(g.memoryGb);
  const tgp = positive(g.tgpW);

  let title: string;
  if (memory !== null) title = `${formatNumber(memory)} GB of video memory`;
  else title = discrete ? 'Dedicated graphics' : 'Integrated graphics';

  const facts: StoryFact[] = [];
  if (tgp !== null) facts.push({ label: 'Graphics power', value: `${formatNumber(tgp)} W` });

  return {
    id: 'graphics',
    kicker: 'Graphics',
    title,
    stat: { parts: [textPart(shortGpuName(name))], label: `Graphics: ${name}` },
    facts,
    plate: photo ? PHOTO_PLATES.graphics : { view: 'front', rotate: 3, x: 4, ...DECK_ZOOM },
    mark: photo ? null : { kind: 'gpu' },
  };
}

function batteryChapter(laptop: StoryLaptop, photo: boolean): LaptopStoryChapter | null {
  const b = laptop.specs.battery ?? {};
  const wh = positive(b.capacityWh);
  if (wh === null) return null;
  const charger = positive(b.chargerW);
  const hours = positive(b.claimedHours);

  let title: string;
  if (hours !== null) title = `Up to ${formatNumber(hours)} hours, ${laptop.brand.trim() || 'the maker'} says`;
  else if (charger !== null) title = `${formatNumber(charger)} W charger`;
  else title = 'Battery capacity';

  const facts: StoryFact[] = [];
  if (hours !== null && charger !== null) facts.push({ label: 'Charger', value: `${formatNumber(charger)} W` });
  const fast = filled(b.fastCharge);
  if (fast) facts.push({ label: 'Fast charging', value: fast });
  if (b.usbCCharging !== undefined) facts.push({ label: 'USB-C charging', value: b.usbCCharging ? 'Yes' : 'No' });

  return {
    id: 'battery',
    kicker: 'Battery',
    title,
    stat: { parts: [numberPart(wh, 'Wh')], label: `${formatWh(wh)} battery` },
    facts,
    plate: photo ? PHOTO_PLATES.battery : { view: 'front', rotate: -2, x: 8, ...DECK_ZOOM },
    mark: photo ? null : { kind: 'battery' },
  };
}

function designChapter(laptop: StoryLaptop, photo: boolean): LaptopStoryChapter | null {
  const build = laptop.specs.build ?? {};
  const weight = positive(build.weightKg);
  const thickness = positive(build.thicknessMm);
  const width = positive(build.widthMm);
  const depth = positive(build.depthMm);
  const materials = filled(build.materials);
  const formFactor = filled(build.formFactor);
  const durability = filled(build.durability);
  if (weight === null && thickness === null) return null;

  const parts: StoryStatPart[] = [];
  const spoken: string[] = [];
  if (weight !== null) {
    parts.push(numberPart(weight, 'kg', formatMeasure));
    spoken.push(`${formatMeasure(weight)} kilograms`);
  }
  if (thickness !== null) {
    parts.push(numberPart(thickness, 'mm', formatMeasure));
    spoken.push(`${formatMeasure(thickness)} mm thick`);
  }

  const dimensions =
    width !== null && depth !== null
      ? [width, depth, ...(thickness !== null ? [thickness] : [])].map(formatMeasure).join(' × ') + ' mm'
      : null;

  let title: string;
  if (materials) title = materials;
  else if (formFactor) title = formFactor;
  else if (dimensions) title = dimensions;
  else title = 'Size and weight';

  const facts: StoryFact[] = [];
  if (dimensions && title !== dimensions) facts.push({ label: 'Dimensions', value: dimensions });
  if (formFactor && title !== formFactor) facts.push({ label: 'Form factor', value: formFactor });
  if (durability) facts.push({ label: 'Durability', value: durability });
  const colours = laptop.colors.map((c) => c.name.trim()).filter(Boolean);
  if (colours.length > 0) facts.push({ label: colours.length === 1 ? 'Colour' : 'Colours', value: colours.join(', ') });

  const mm = (value: number | null): string | null => (value === null ? null : `${formatMeasure(value)} mm`);
  return {
    id: 'design',
    kicker: 'Design',
    title,
    stat: { parts, label: capitalise(spoken.join(', ')) },
    facts,
    plate: photo ? PHOTO_PLATES.design : { view: 'side', rotate: 0, scale: 0.96, x: 0, y: 0 },
    mark:
      photo || (thickness === null && depth === null)
        ? null
        : { kind: 'dimensions', thickness: mm(thickness), depth: mm(depth) },
  };
}

/**
 * The story's chapters in reading order: display, processor, graphics,
 * battery, design. A chapter without its headline data is left out, and the
 * whole story is empty when fewer than MIN_STORY_CHAPTERS remain.
 */
export function laptopStoryChapters(laptop: StoryLaptop): LaptopStoryChapter[] {
  const photo = Boolean(filled(laptop.imageUrl));
  const chapters = [
    displayChapter(laptop, photo),
    processorChapter(laptop, photo),
    graphicsChapter(laptop, photo),
    batteryChapter(laptop, photo),
    designChapter(laptop, photo),
  ].filter((chapter): chapter is LaptopStoryChapter => chapter !== null);
  return chapters.length >= MIN_STORY_CHAPTERS ? chapters : [];
}

/** The section heading: "Dell XPS 13 in numbers". */
export function laptopStoryHeading(name: string): string {
  return `${name} in numbers`;
}

/** "Display, processor, graphics and battery: what the spec sheet says, one chapter at a time." */
export function laptopStoryIntro(chapters: readonly Pick<LaptopStoryChapter, 'kicker'>[]): string {
  const topics = joinWords(chapters.map((chapter) => chapter.kicker.toLowerCase()));
  return `${capitalise(topics)}: what the spec sheet says, one chapter at a time.`;
}

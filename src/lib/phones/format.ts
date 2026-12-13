import {
  deviceDescription,
  deviceName,
  deviceSlug,
  deviceTitle,
  formatLongDate,
  formatMeasure,
  formatNumber,
  formatStorage,
  ipRating,
  ipWords,
  isUpcoming,
  joinWords,
  launchAnswer,
  pixelDensity,
  priceAnswer,
  specTable,
  subScoreEntries,
  variantLabel,
  withUnit,
  yesNo,
  type KeySpec as DeviceKeySpec,
  type QuickAnswer,
  type SpecTableGroup as DeviceSpecTableGroup,
  type SubScoreEntry as DeviceSubScoreEntry,
  type TitleInput,
} from '../devices/format';
import {
  CAMERA_ROLE_LABELS,
  SPEC_GROUPS,
  SPEC_GROUP_LABELS,
  SUB_SCORE_KEYS,
  SUB_SCORE_LABELS,
  type CameraSpec,
  type ColorOption,
  type PhoneSpecs,
  type SpecGroupId,
  type SubScoreKey,
  type SubScores,
  type Variant,
} from './types';

/**
 * Pure derivations for phone pages (ADR-016). Every visible summary — key
 * specs, the spec table, titles, descriptions, the OG card — is computed from
 * the same admin fields, so the page cannot contradict itself.
 *
 * The kind-independent helpers (numbers, prices, dates, scores, the table
 * builder) live in src/lib/devices/format.ts (ADR-021) and are re-exported
 * here, so every existing import keeps working. Safe for server and client code.
 */

export {
  DEFAULT_BODY_HEX,
  formatInr,
  formatLongDate,
  formatMeasure,
  formatMonthYear,
  formatNumber,
  formatScore,
  formatStorage,
  ipRating,
  ipWords,
  isUpcoming,
  launchVerb,
  lowestPrice,
  pixelDensity,
  priceRange,
  readerReviewStats,
  scoreLabel,
  toBrandSlug,
  variantLabel,
  type IpRating,
  type QuickAnswer,
  type SpecRow,
} from '../devices/format';

/** "Samsung" + "Galaxy S23" → "Samsung Galaxy S23"; never repeats the brand ("Google" + "Google Pixel 9"). */
export function phoneName(brand: string, model: string): string {
  return deviceName(brand, model);
}

export function phoneSlug(brand: string, model: string): string {
  return deviceSlug(brand, model);
}

/** 200 → "200 MP", 12.5 → "12.5 MP" */
export function formatMegapixels(mp: number): string {
  return `${formatNumber(mp)} MP`;
}

export function rearCameras(specs: PhoneSpecs): CameraSpec[] {
  return (specs.cameras ?? []).filter((camera) => camera.role !== 'front');
}

export function frontCameras(specs: PhoneSpecs): CameraSpec[] {
  return (specs.cameras ?? []).filter((camera) => camera.role === 'front');
}

/** The main rear camera: the first with role "main", else the first rear camera. */
export function mainCamera(specs: PhoneSpecs): CameraSpec | null {
  const rear = rearCameras(specs);
  return rear.find((camera) => camera.role === 'main') ?? rear[0] ?? null;
}

/** "Wide" / "Telephoto 3x" */
export function cameraName(camera: CameraSpec): string {
  const label = CAMERA_ROLE_LABELS[camera.role];
  return camera.zoom && (camera.role === 'telephoto' || camera.role === 'periscope')
    ? `${label} ${camera.zoom}`
    : label;
}

/** "200 MP, f/1.7, OIS, Laser AF" */
export function cameraDetail(camera: CameraSpec): string {
  return [formatMegapixels(camera.megapixels), camera.aperture, camera.features].filter(Boolean).join(', ');
}

/**
 * Text for the poster's diagonal band when the admin left it empty: the most
 * distinctive number on the spec sheet.
 */
export function autoHeadline(specs: PhoneSpecs): string | null {
  const main = mainCamera(specs);
  if (main && main.megapixels >= 48) return `${formatNumber(main.megapixels)}MP camera`;
  const capacity = specs.battery?.capacityMah;
  if (capacity && capacity >= 5000) return `${formatNumber(capacity)} mAh battery`;
  const hz = specs.display?.refreshRate;
  if (hz && hz >= 120) return `${hz}Hz display`;
  return specs.performance?.chipset ?? null;
}

/** One line for cards and meta descriptions: '6.8" display · Snapdragon 8 Gen 2 · 5,000 mAh'. */
export function keyLine(specs: PhoneSpecs): string {
  const parts: string[] = [];
  if (specs.display?.sizeInches) parts.push(`${formatMeasure(specs.display.sizeInches)}" display`);
  if (specs.performance?.chipset) parts.push(specs.performance.chipset);
  const main = mainCamera(specs);
  if (main) parts.push(`${formatMegapixels(main.megapixels)} camera`);
  if (specs.battery?.capacityMah) parts.push(`${formatNumber(specs.battery.capacityMah)} mAh`);
  return parts.join(' · ');
}

export type KeySpecId = 'display' | 'chipset' | 'camera' | 'battery' | 'memory' | 'software';

export type KeySpec = DeviceKeySpec<KeySpecId>;

/** The six headline tiles under the hero. Tiles without data are left out. */
export function keySpecs(specs: PhoneSpecs, variants: readonly Variant[]): KeySpec[] {
  const tiles: KeySpec[] = [];
  const d = specs.display;
  if (d?.sizeInches) {
    tiles.push({
      id: 'display',
      label: 'Display',
      value: `${formatMeasure(d.sizeInches)}"`,
      detail: [d.refreshRate ? `${d.refreshRate} Hz` : '', d.type ?? ''].filter(Boolean).join(' · '),
    });
  }
  const p = specs.performance;
  if (p?.chipset) tiles.push({ id: 'chipset', label: 'Chipset', value: p.chipset, detail: p.process ?? '' });
  const main = mainCamera(specs);
  if (main) {
    const count = rearCameras(specs).length;
    tiles.push({
      id: 'camera',
      label: 'Main camera',
      value: formatMegapixels(main.megapixels),
      detail: count > 1 ? `${count} rear cameras` : (main.aperture ?? ''),
    });
  }
  const b = specs.battery;
  if (b?.capacityMah) {
    tiles.push({
      id: 'battery',
      label: 'Battery',
      value: `${formatNumber(b.capacityMah)} mAh`,
      detail: b.wiredW ? `${formatNumber(b.wiredW)} W wired` : '',
    });
  }
  if (variants.length > 0) {
    const rams = [...new Set(variants.map((v) => v.ramGb))].sort((a, b2) => a - b2);
    const storages = [...new Set(variants.map((v) => v.storageGb))].sort((a, b2) => a - b2);
    tiles.push({
      id: 'memory',
      label: 'RAM + storage',
      value: rams.map((r) => `${formatNumber(r)}`).join('/') + ' GB',
      detail:
        storages.length > 1
          ? `${formatStorage(storages[0] as number)} – ${formatStorage(storages[storages.length - 1] as number)}`
          : formatStorage(storages[0] as number),
    });
  }
  const s = specs.software;
  if (s?.os) tiles.push({ id: 'software', label: 'Software', value: s.os, detail: s.updates ?? '' });
  return tiles;
}

export type SpecTableGroup = DeviceSpecTableGroup<SpecGroupId>;

interface SpecTableInput {
  specs: PhoneSpecs;
  variants: readonly Variant[];
  colors: readonly ColorOption[];
  launchDate: string | null;
}

/** The full specification table: every filled field plus the admin's extra rows, grouped and ordered. */
export function buildSpecTable({ specs, variants, colors, launchDate }: SpecTableInput): SpecTableGroup[] {
  const table = specTable(SPEC_GROUPS, SPEC_GROUP_LABELS);
  const { add } = table;

  if (launchDate) add('launch', 'Launch date', formatLongDate(launchDate));

  const d = specs.display ?? {};
  add('display', 'Size', d.sizeInches ? `${formatMeasure(d.sizeInches)} inches` : null);
  add('display', 'Type', d.type);
  add('display', 'Resolution', d.resolution);
  const ppi = pixelDensity(d.sizeInches, d.resolution);
  add('display', 'Pixel density', ppi ? `${ppi} ppi` : null);
  add('display', 'Refresh rate', withUnit(d.refreshRate, 'Hz'));
  add('display', 'Peak brightness', withUnit(d.peakBrightness, 'nits'));
  add('display', 'Protection', d.protection);

  const p = specs.performance ?? {};
  add('performance', 'Chipset', p.chipset);
  add('performance', 'CPU', p.cpu);
  add('performance', 'GPU', p.gpu);
  add('performance', 'Process', p.process);

  if (variants.length > 0) {
    add('memory', 'Variants', variants.map(variantLabel).join(', '));
  }

  for (const camera of rearCameras(specs)) add('cameras', cameraName(camera), cameraDetail(camera));
  for (const camera of frontCameras(specs)) add('cameras', 'Front', cameraDetail(camera));

  add('video', 'Rear', specs.video?.rear);
  add('video', 'Front', specs.video?.front);

  const b = specs.battery ?? {};
  add('battery', 'Capacity', withUnit(b.capacityMah, 'mAh'));
  add('battery', 'Wired charging', withUnit(b.wiredW, 'W'));
  add('battery', 'Wireless charging', withUnit(b.wirelessW, 'W'));
  add('battery', 'Reverse wireless', withUnit(b.reverseW, 'W'));

  const build = specs.build ?? {};
  if (build.heightMm && build.widthMm && build.thicknessMm) {
    add(
      'design',
      'Dimensions',
      `${formatMeasure(build.heightMm)} × ${formatMeasure(build.widthMm)} × ${formatMeasure(build.thicknessMm)} mm`,
    );
  }
  add('design', 'Weight', withUnit(build.weightG, 'g'));
  add('design', 'Materials', build.materials);
  add('design', 'Water and dust', build.ipRating);
  if (colors.length > 0) add('design', 'Colours', colors.map((c) => c.name).join(', '));

  add('software', 'Operating system', specs.software?.os);
  add('software', 'Updates', specs.software?.updates);

  const c = specs.connectivity ?? {};
  add('connectivity', 'Network', c.network);
  add('connectivity', 'Wi-Fi', c.wifi);
  add('connectivity', 'Bluetooth', c.bluetooth);
  add('connectivity', 'NFC', yesNo(c.nfc));
  add('connectivity', 'USB', c.usb);
  add('connectivity', 'SIM', c.sim);

  add('audio', 'Speakers', specs.audio?.speakers);
  add('audio', '3.5 mm jack', yesNo(specs.audio?.headphoneJack));

  add('sensors', 'Sensors', specs.sensors);

  for (const extra of specs.extras ?? []) add(extra.group, extra.label, extra.value);

  return table.groups();
}

export type SubScoreEntry = DeviceSubScoreEntry<SubScoreKey>;

export function subScoreList(subScores: SubScores): SubScoreEntry[] {
  return subScoreEntries(SUB_SCORE_KEYS, SUB_SCORE_LABELS, subScores);
}

/**
 * <title> without the site name (the layout template adds it). Includes the
 * month only when prices were actually checked that month (see deviceTitle).
 */
export function phoneTitle(input: TitleInput): string {
  return deviceTitle(input);
}

interface DescriptionInput {
  name: string;
  specs: PhoneSpecs;
  priceFrom: number | null;
  score: number | null;
  metaDescription?: string | null;
}

/** Meta description generated from the spec sheet unless the admin wrote one. */
export function phoneDescription({ name, specs, priceFrom, score, metaDescription }: DescriptionInput): string {
  return deviceDescription({ name, keyLine: keyLine(specs), priceFrom, score, metaDescription });
}

interface QuickAnswerInput {
  name: string;
  specs: PhoneSpecs;
  variants: readonly Variant[];
  priceFrom: number | null;
  launchDate: string | null;
  /** The page's clock (ms since the epoch), so an announced phone is never described as launched. */
  now: number;
}

/**
 * Short, factual answers to the questions people search for, built only from
 * the spec sheet: nothing here is invented. Shown as plain content (FAQ rich
 * results ended in May 2026, so there is no FAQPage markup).
 */
export function quickAnswers({ name, specs, variants, priceFrom, launchDate, now }: QuickAnswerInput): QuickAnswer[] {
  const answers: QuickAnswer[] = [];
  const upcoming = isUpcoming(launchDate, now);
  // "Launched" needs a launch date that has passed; an undated phone's price is just its price.
  const launched = launchDate !== null && !upcoming;

  const price = priceAnswer(name, variants, priceFrom, launched, variantLabel);
  if (price) answers.push(price);

  const chipset = specs.performance?.chipset;
  if (chipset) {
    const process = specs.performance?.process ? `, built on a ${specs.performance.process} process` : '';
    answers.push({ question: `Which processor does the ${name} use?`, answer: `It runs on the ${chipset}${process}.` });
  }

  const d = specs.display;
  if (d?.sizeInches) {
    const details = [
      d.type,
      d.resolution ? `${d.resolution} resolution` : '',
      d.refreshRate ? `up to ${d.refreshRate} Hz` : '',
    ]
      .filter(Boolean)
      .join(', ');
    answers.push({
      question: `How big is the ${name} screen?`,
      answer: `It has a ${formatMeasure(d.sizeInches)}-inch display${details ? ` (${details})` : ''}.`,
    });
  }

  const b = specs.battery;
  if (b?.capacityMah) {
    const charging = [
      b.wiredW ? `${formatNumber(b.wiredW)} W wired` : '',
      b.wirelessW ? `${formatNumber(b.wirelessW)} W wireless` : '',
      b.reverseW ? `${formatNumber(b.reverseW)} W reverse wireless` : '',
    ].filter(Boolean);
    answers.push({
      question: `How big is the ${name} battery?`,
      answer: `It has a ${formatNumber(b.capacityMah)} mAh battery${charging.length ? ` with ${joinWords(charging)} charging` : ''}.`,
    });
  }

  const rear = rearCameras(specs);
  if (rear.length > 0) {
    const front = frontCameras(specs);
    const list = rear.map((camera) => `${formatMegapixels(camera.megapixels)} ${cameraName(camera).toLowerCase()}`);
    const selfie = front[0] ? `, plus a ${formatMegapixels(front[0].megapixels)} front camera` : '';
    answers.push({
      question: `How many cameras does the ${name} have?`,
      answer: `${rear.length === 1 ? 'One rear camera' : `${rear.length} rear cameras`}: ${joinWords(list)}${selfie}.`,
    });
  }

  // Worded from the code's digits, as the story's design chapter is: IPX8 is not a dust rating.
  const ip = ipRating(specs.build?.ipRating);
  if (ip) {
    answers.push({
      question: `Is the ${name} water resistant?`,
      answer: ip.water
        ? `Yes. It is rated ${ip.code} for ${ipWords(ip)}.`
        : `It has no water rating. Its ${ip.code} rating covers ${ip.dust ? 'dust only' : 'neither dust nor water'}.`,
    });
  }

  const jack = specs.audio?.headphoneJack;
  if (jack !== undefined) {
    answers.push({
      question: `Does the ${name} have a headphone jack?`,
      answer: jack ? 'Yes, it has a 3.5 mm headphone jack.' : 'No. Use USB-C or Bluetooth headphones instead.',
    });
  }

  if (specs.software?.updates) {
    answers.push({
      question: `How long will the ${name} get software updates?`,
      answer: `The maker promises ${specs.software.updates}.`,
    });
  }

  const launch = launchAnswer(name, launchDate, upcoming);
  if (launch) answers.push(launch);

  return answers;
}

import {
  deviceDescription,
  deviceName,
  deviceSlug,
  deviceTitle,
  formatLongDate,
  formatMeasure,
  formatNumber,
  formatStorage,
  isUpcoming,
  joinWords,
  launchAnswer,
  pixelDensity,
  priceAnswer,
  specTable,
  subScoreEntries,
  withUnit,
  yesNo,
  type KeySpec,
  type QuickAnswer,
  type SpecTableGroup,
  type SubScoreEntry,
  type TitleInput,
} from '../devices/format';
import type { ColorOption } from '../devices/types';
import {
  LAPTOP_SPEC_GROUPS,
  LAPTOP_SPEC_GROUP_LABELS,
  LAPTOP_SUB_SCORE_KEYS,
  LAPTOP_SUB_SCORE_LABELS,
  type LaptopSpecGroupId,
  type LaptopSpecs,
  type LaptopSubScoreKey,
  type LaptopSubScores,
  type LaptopVariant,
} from './types';

/**
 * Pure derivations for laptop pages (ADR-021). Every visible summary — key
 * specs, the spec table, titles, descriptions, the OG card — is computed from
 * the same admin fields, so the page cannot contradict itself. Nothing is
 * invented: a field the admin left empty is simply absent from the page.
 *
 * Safe for server and client code; the number, date and price formatting is
 * shared with phones (src/lib/devices/format.ts).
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
  isUpcoming,
  launchVerb,
  lowestPrice,
  priceRange,
  scoreLabel,
  toBrandSlug,
  type QuickAnswer,
} from '../devices/format';

export function laptopName(brand: string, model: string): string {
  return deviceName(brand, model);
}

export function laptopSlug(brand: string, model: string): string {
  return deviceSlug(brand, model);
}

/** 1.2 → "1.2 kg", 1.245 → "1.25 kg" (two decimals at most, like other measurements). */
export function formatKg(kg: number): string {
  return `${formatMeasure(kg)} kg`;
}

/** 75 → "75 Wh" */
export function formatWh(wh: number): string {
  return `${formatNumber(wh)} Wh`;
}

/** Discrete graphics names as stated: RTX, GTX, GeForce, Radeon RX, Arc A/B-series, Quadro, RTX PRO. */
const DISCRETE_GPU = /\b(?:rtx|gtx|geforce|radeon\s+rx|quadro|rtx\s+pro)\b|\barc\s+[ab]\d{3}/i;

/**
 * Whether the graphics are a separate chip: the maker states video memory, or
 * the name is one of the discrete families. Integrated graphics ("Intel Arc
 * Graphics", "Radeon 780M", Apple's GPU) are neither.
 */
export function isDiscreteGpu(specs: LaptopSpecs): boolean {
  const g = specs.graphics;
  if (!g) return false;
  if (typeof g.memoryGb === 'number' && g.memoryGb > 0) return true;
  return Boolean(g.name && DISCRETE_GPU.test(g.name));
}

/** "NVIDIA GeForce RTX 4060 Laptop GPU" → "RTX 4060": the family and number, which is how people say it. */
export function shortGpuName(name: string): string {
  return name
    .replace(/\b(?:nvidia|amd|intel|qualcomm|apple)\b\s*/gi, '')
    .replace(/\bgeforce\b\s*/gi, '')
    .replace(/\blaptop gpu\b/gi, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

/** "Intel Core Ultra 7 155H" → "Core Ultra 7 155H": the maker is already on the page. */
export function shortCpuName(name: string): string {
  return name.replace(/^(?:intel|amd|qualcomm|apple|mediatek)\s+/i, '').trim();
}

/** "Core Ultra 7 155H · 16 GB + 1 TB", or "Core i7 · RTX 4060 · 16 GB + 512 GB". */
export function laptopVariantLabel(variant: LaptopVariant): string {
  const parts: string[] = [];
  if (variant.processor?.trim()) parts.push(shortCpuName(variant.processor));
  if (variant.graphics?.trim()) parts.push(shortGpuName(variant.graphics));
  parts.push(`${formatNumber(variant.ramGb)} GB + ${formatStorage(variant.storageGb)}`);
  return parts.join(' · ');
}

/** One line for cards and meta descriptions: 'Core Ultra 7 155H · RTX 4060 · 14" OLED · 75 Wh · 1.2 kg'. */
export function laptopKeyLine(specs: LaptopSpecs): string {
  const parts: string[] = [];
  if (specs.processor?.name) parts.push(shortCpuName(specs.processor.name));
  if (specs.graphics?.name && isDiscreteGpu(specs)) parts.push(shortGpuName(specs.graphics.name));
  const d = specs.display;
  if (d?.sizeInches) parts.push(`${formatMeasure(d.sizeInches)}" ${d.type ?? 'display'}`);
  if (specs.battery?.capacityWh) parts.push(formatWh(specs.battery.capacityWh));
  if (specs.build?.weightKg) parts.push(formatKg(specs.build.weightKg));
  return parts.join(' · ');
}

/**
 * Text for the poster's diagonal band when the admin left it empty: the most
 * distinctive fact on the spec sheet, in this order: a discrete GPU, an OLED or
 * fast screen, a big battery, a light body, the processor.
 */
export function laptopAutoHeadline(specs: LaptopSpecs): string | null {
  const g = specs.graphics;
  if (g?.name && isDiscreteGpu(specs)) return `${shortGpuName(g.name)} graphics`;
  const d = specs.display;
  const oled = Boolean(d?.type && /oled|amoled/i.test(d.type));
  if (oled && d?.refreshRate && d.refreshRate >= 90) return `${d.refreshRate}Hz OLED`;
  if (oled) return 'OLED display';
  if (d?.refreshRate && d.refreshRate >= 120) return `${d.refreshRate}Hz display`;
  const wh = specs.battery?.capacityWh;
  if (wh && wh >= 70) return `${formatNumber(wh)} Wh battery`;
  const kg = specs.build?.weightKg;
  if (kg && kg <= 1.3) return `${formatMeasure(kg)} kg light`;
  return specs.processor?.name ? shortCpuName(specs.processor.name) : null;
}

export type LaptopKeySpecId = 'processor' | 'graphics' | 'display' | 'memory' | 'battery' | 'weight';

export type LaptopKeySpec = KeySpec<LaptopKeySpecId>;

/** The six headline tiles under the hero: processor, graphics, display, memory, battery, weight. Tiles without data are left out. */
export function laptopKeySpecs(specs: LaptopSpecs, variants: readonly LaptopVariant[]): LaptopKeySpec[] {
  const tiles: LaptopKeySpec[] = [];
  const p = specs.processor;
  if (p?.name) {
    tiles.push({
      id: 'processor',
      label: 'Processor',
      value: shortCpuName(p.name),
      detail: p.cores ?? p.process ?? '',
    });
  }
  const g = specs.graphics;
  if (g?.name) {
    tiles.push({
      id: 'graphics',
      label: 'Graphics',
      value: shortGpuName(g.name),
      detail: g.memoryGb ? `${formatNumber(g.memoryGb)} GB video memory` : isDiscreteGpu(specs) ? '' : 'Integrated',
    });
  }
  const d = specs.display;
  if (d?.sizeInches) {
    tiles.push({
      id: 'display',
      label: 'Display',
      value: `${formatMeasure(d.sizeInches)}"`,
      detail: [d.refreshRate ? `${d.refreshRate} Hz` : '', d.type ?? ''].filter(Boolean).join(' · '),
    });
  }
  if (variants.length > 0) {
    const rams = [...new Set(variants.map((v) => v.ramGb))].sort((a, b) => a - b);
    const storages = [...new Set(variants.map((v) => v.storageGb))].sort((a, b) => a - b);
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
  const b = specs.battery;
  if (b?.capacityWh) {
    tiles.push({
      id: 'battery',
      label: 'Battery',
      value: formatWh(b.capacityWh),
      detail: b.chargerW
        ? `${formatNumber(b.chargerW)} W charger`
        : b.claimedHours
          ? `up to ${formatNumber(b.claimedHours)} hours claimed`
          : '',
    });
  }
  const build = specs.build;
  if (build?.weightKg) {
    tiles.push({
      id: 'weight',
      label: 'Weight',
      value: formatKg(build.weightKg),
      detail: build.thicknessMm ? `${formatMeasure(build.thicknessMm)} mm thick` : (build.formFactor ?? ''),
    });
  }
  return tiles;
}

export type LaptopSpecTableGroup = SpecTableGroup<LaptopSpecGroupId>;

interface SpecTableInput {
  specs: LaptopSpecs;
  variants: readonly LaptopVariant[];
  colors: readonly ColorOption[];
  launchDate: string | null;
}

/** The full specification table: every filled field plus the admin's extra rows, grouped and ordered. */
export function buildLaptopSpecTable({ specs, variants, colors, launchDate }: SpecTableInput): LaptopSpecTableGroup[] {
  const table = specTable(LAPTOP_SPEC_GROUPS, LAPTOP_SPEC_GROUP_LABELS);
  const { add } = table;

  if (launchDate) add('launch', 'Launch date', formatLongDate(launchDate));

  const p = specs.processor ?? {};
  add('processor', 'Processor', p.name);
  add('processor', 'Cores', p.cores);
  add('processor', 'Boost clock', p.boostGhz ? `${formatMeasure(p.boostGhz)} GHz` : null);
  add('processor', 'Process', p.process);
  add('processor', 'NPU', withUnit(p.npuTops, 'TOPS'));

  const g = specs.graphics ?? {};
  add('graphics', 'Graphics', g.name);
  add('graphics', 'Video memory', withUnit(g.memoryGb, 'GB'));
  add('graphics', 'Graphics power', withUnit(g.tgpW, 'W'));

  if (variants.length > 0) add('memory', 'Configurations', variants.map(laptopVariantLabel).join(', '));
  const m = specs.memory ?? {};
  add('memory', 'RAM type', m.ramType);
  add('memory', 'Maximum RAM', withUnit(m.maxRamGb, 'GB'));
  add('memory', 'Upgradeable RAM', yesNo(m.ramUpgradeable));
  add('memory', 'Storage type', m.storageType);
  add('memory', 'Storage slots', m.storageSlots);

  const d = specs.display ?? {};
  add('display', 'Size', d.sizeInches ? `${formatMeasure(d.sizeInches)} inches` : null);
  add('display', 'Type', d.type);
  add('display', 'Resolution', d.resolution);
  const ppi = pixelDensity(d.sizeInches, d.resolution);
  add('display', 'Pixel density', ppi ? `${ppi} ppi` : null);
  add('display', 'Refresh rate', withUnit(d.refreshRate, 'Hz'));
  add('display', 'Peak brightness', withUnit(d.peakBrightness, 'nits'));
  add('display', 'Aspect ratio', d.aspectRatio);
  add('display', 'Colour gamut', d.colorGamut);
  add('display', 'Touchscreen', yesNo(d.touch));

  const b = specs.battery ?? {};
  add('battery', 'Capacity', withUnit(b.capacityWh, 'Wh'));
  add('battery', 'Charger', withUnit(b.chargerW, 'W'));
  add('battery', 'Claimed battery life', b.claimedHours ? `Up to ${formatNumber(b.claimedHours)} hours` : null);
  add('battery', 'Fast charging', b.fastCharge);
  add('battery', 'USB-C charging', yesNo(b.usbCCharging));

  const ports = specs.ports ?? {};
  add('ports', 'USB-C', ports.usbC);
  add('ports', 'USB-A', ports.usbA);
  add('ports', 'HDMI', ports.hdmi);
  add('ports', 'Card reader', ports.cardReader);
  add('ports', 'Ethernet', ports.ethernet);
  add('ports', '3.5 mm jack', yesNo(ports.headphoneJack));
  add('ports', 'Wi-Fi', ports.wifi);
  add('ports', 'Bluetooth', ports.bluetooth);
  add('ports', 'Other', ports.other);

  const input = specs.input ?? {};
  add('input', 'Keyboard', input.keyboard);
  add('input', 'Number pad', yesNo(input.numpad));
  add('input', 'Trackpad', input.trackpad);
  add('input', 'Fingerprint reader', yesNo(input.fingerprint));
  add('input', 'Face unlock', yesNo(input.faceUnlock));

  const build = specs.build ?? {};
  if (build.widthMm && build.depthMm && build.thicknessMm) {
    add(
      'build',
      'Dimensions',
      `${formatMeasure(build.widthMm)} × ${formatMeasure(build.depthMm)} × ${formatMeasure(build.thicknessMm)} mm`,
    );
  } else {
    add('build', 'Thickness', build.thicknessMm ? `${formatMeasure(build.thicknessMm)} mm` : null);
  }
  add('build', 'Weight', build.weightKg ? formatKg(build.weightKg) : null);
  add('build', 'Materials', build.materials);
  add('build', 'Form factor', build.formFactor);
  add('build', 'Durability', build.durability);
  if (colors.length > 0) add('build', 'Colours', colors.map((c) => c.name).join(', '));

  add('software', 'Operating system', specs.software?.os);
  add('software', 'Preinstalled software', specs.software?.preinstalled);
  add('software', 'Warranty', specs.software?.warranty);

  const a = specs.audio ?? {};
  add('audio', 'Speakers', a.speakers);
  add('audio', 'Microphones', a.microphones);
  add('audio', 'Webcam', a.webcam);
  add('audio', 'Privacy shutter', yesNo(a.privacyShutter));

  for (const extra of specs.extras ?? []) add(extra.group, extra.label, extra.value);

  return table.groups();
}

export type LaptopSubScoreEntry = SubScoreEntry<LaptopSubScoreKey>;

export function laptopSubScoreList(subScores: LaptopSubScores): LaptopSubScoreEntry[] {
  return subScoreEntries(LAPTOP_SUB_SCORE_KEYS, LAPTOP_SUB_SCORE_LABELS, subScores);
}

/** <title> without the site name (see deviceTitle: the month only when prices were checked). */
export function laptopTitle(input: TitleInput): string {
  return deviceTitle(input);
}

interface DescriptionInput {
  name: string;
  specs: LaptopSpecs;
  priceFrom: number | null;
  score: number | null;
  metaDescription?: string | null;
}

/** Meta description generated from the spec sheet unless the admin wrote one. */
export function laptopDescription({ name, specs, priceFrom, score, metaDescription }: DescriptionInput): string {
  return deviceDescription({ name, keyLine: laptopKeyLine(specs), priceFrom, score, metaDescription });
}

interface QuickAnswerInput {
  name: string;
  /** The maker, for "Dell claims up to 18 hours". */
  brand: string;
  specs: LaptopSpecs;
  variants: readonly LaptopVariant[];
  priceFrom: number | null;
  launchDate: string | null;
  /** The page's clock (ms since the epoch), so an announced laptop is never described as launched. */
  now: number;
}

/**
 * Short, factual answers to the questions people search for about a laptop,
 * built only from the spec sheet: nothing here is invented. Shown as plain
 * content (no FAQPage markup, as for phones).
 */
export function laptopQuickAnswers({
  name,
  brand,
  specs,
  variants,
  priceFrom,
  launchDate,
  now,
}: QuickAnswerInput): QuickAnswer[] {
  const answers: QuickAnswer[] = [];
  const upcoming = isUpcoming(launchDate, now);
  const launched = launchDate !== null && !upcoming;

  const price = priceAnswer(name, variants, priceFrom, launched, laptopVariantLabel);
  if (price) answers.push(price);

  const p = specs.processor;
  if (p?.name) {
    const cores = p.cores ? ` with ${p.cores}` : '';
    const process = p.process ? `, built on a ${p.process} process` : '';
    answers.push({
      question: `Which processor does the ${name} use?`,
      answer: `It runs on the ${p.name}${cores}${process}.`,
    });
  }

  const g = specs.graphics;
  if (g?.name) {
    answers.push({
      question: `Does the ${name} have a dedicated graphics card?`,
      answer: isDiscreteGpu(specs)
        ? `Yes. It has the ${g.name}${g.memoryGb ? ` with ${formatNumber(g.memoryGb)} GB of video memory` : ''}.`
        : `No. It uses the integrated ${g.name}.`,
    });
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
  if (b?.capacityWh) {
    if (b.claimedHours) {
      answers.push({
        question: `How long does the ${name} battery last?`,
        answer: `${brand.trim() || 'The maker'} claims up to ${formatNumber(b.claimedHours)} hours from its ${formatWh(b.capacityWh)} battery.`,
      });
    } else {
      const charger = b.chargerW ? ` with a ${formatNumber(b.chargerW)} W charger` : '';
      const usbC = b.usbCCharging ? ', and it charges over USB-C' : '';
      answers.push({
        question: `How big is the ${name} battery?`,
        answer: `It has a ${formatWh(b.capacityWh)} battery${charger}${usbC}.`,
      });
    }
  }

  const build = specs.build;
  if (build?.weightKg) {
    const thickness = build.thicknessMm ? ` and is ${formatMeasure(build.thicknessMm)} mm thick` : '';
    answers.push({
      question: `How much does the ${name} weigh?`,
      answer: `It weighs ${formatKg(build.weightKg)}${thickness}.`,
    });
  }

  const m = specs.memory;
  if (m?.ramUpgradeable !== undefined) {
    const max = m.maxRamGb ? ` up to ${formatNumber(m.maxRamGb)} GB` : '';
    answers.push({
      question: `Can you upgrade the RAM in the ${name}?`,
      answer: m.ramUpgradeable
        ? `Yes. The RAM can be upgraded${max}.`
        : `No. The RAM cannot be changed after purchase${m.maxRamGb ? `, so choose the configuration you need (up to ${formatNumber(m.maxRamGb)} GB)` : ''}.`,
    });
  }

  const ports = specs.ports;
  if (ports && (ports.usbC || ports.usbA || ports.hdmi)) {
    const list = [ports.usbC, ports.usbA, ports.hdmi, ports.cardReader, ports.ethernet].filter(
      (value): value is string => Boolean(value),
    );
    if (ports.headphoneJack) list.push('a 3.5 mm headphone jack');
    answers.push({ question: `What ports does the ${name} have?`, answer: `${joinWords(list)}.` });
  }

  const launch = launchAnswer(name, launchDate, upcoming);
  if (launch) answers.push(launch);

  return answers;
}

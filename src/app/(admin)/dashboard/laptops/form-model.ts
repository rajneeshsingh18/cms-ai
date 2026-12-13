import {
  SECTION_ORDER,
  YES_NO,
  blank,
  isBlankHtml,
  looseNumber,
  money,
  numberOrText,
  sameValue,
  sectionOf,
  text,
  withoutBlanks,
  type ColorRow,
  type ErrorSummaryItem,
  type FieldDef,
  type FieldErrors,
  type FillChange,
  type LineRow,
  type SectionId,
  type StoreRow,
  type TriState,
} from '@/app/(admin)/dashboard/phones/form-model';
import type { AdminLaptopRecord } from '@/lib/laptops/admin';
import type { ExtractedLaptopFacts } from '@/lib/laptops/ai';
import { DEFAULT_BODY_HEX, formatInr, laptopName, laptopSlug, lowestPrice } from '@/lib/laptops/format';
import {
  LAPTOP_LIMITS,
  LAPTOP_SPEC_GROUPS,
  LAPTOP_SPEC_GROUP_LABELS,
  LAPTOP_SUB_SCORE_KEYS,
  LAPTOP_SUB_SCORE_LABELS,
  type LaptopSpecGroupId,
  type LaptopSpecs,
  type LaptopSubScoreKey,
  type LaptopVariant,
} from '@/lib/laptops/types';
import { DEFAULT_PALETTE, isPaletteKey, type PaletteKey } from '@/lib/phones/palettes';
import type { StoreLink } from '@/lib/phones/types';

/**
 * The laptop form's model (ADR-021): pure functions shared by the client form
 * and the Server Actions, tested in tests/unit/laptops-admin.test.ts. It
 * mirrors the phone form model and imports its generic helpers (ids, slugs,
 * numbers, row keys, button labels, AI status copy); what is laptop-shaped
 * (the spec field registry, the draft, the payload, the previews, the AI
 * merge) is defined here.
 *
 * The form edits a {@link LaptopDraft}: every input is a string, exactly as
 * typed, so nothing jumps while the admin types. {@link laptopDraftToInput}
 * turns it into the payload `laptopInputSchema` validates on the server.
 */

export {
  SECTION_ORDER,
  SECTION_TITLES,
  blankColor,
  blankLine,
  blankStore,
  fieldId,
  hostOf,
  isBlankHtml,
  looseNumber,
  nextRowKey,
  patchRow,
  quickFillStatus,
  removeRow,
  saveButtonLabel,
  sectionOf,
  tidySlug,
  todayIso,
  type ColorRow,
  type ErrorSummaryItem,
  type FieldDef,
  type FieldErrors,
  type FillChange,
  type LineRow,
  type QuickFillOutcome,
  type SectionId,
  type StoreRow,
  type TriState,
} from '@/app/(admin)/dashboard/phones/form-model';

/* ------------------------------------------------------------------ types */

export interface LaptopExtraRow {
  key: string;
  group: LaptopSpecGroupId | '';
  label: string;
  value: string;
}

export interface LaptopVariantRow {
  key: string;
  processor: string;
  graphics: string;
  ramGb: string;
  storageGb: string;
  price: string;
}

export interface LaptopSpecsDraft {
  processor: { name: string; cores: string; boostGhz: string; process: string; npuTops: string };
  graphics: { name: string; memoryGb: string; tgpW: string };
  memory: { ramType: string; maxRamGb: string; ramUpgradeable: TriState; storageType: string; storageSlots: string };
  display: {
    sizeInches: string;
    type: string;
    resolution: string;
    refreshRate: string;
    peakBrightness: string;
    aspectRatio: string;
    colorGamut: string;
    touch: TriState;
  };
  battery: { capacityWh: string; chargerW: string; claimedHours: string; fastCharge: string; usbCCharging: TriState };
  ports: {
    usbC: string;
    usbA: string;
    hdmi: string;
    cardReader: string;
    ethernet: string;
    headphoneJack: TriState;
    wifi: string;
    bluetooth: string;
    other: string;
  };
  input: { keyboard: string; numpad: TriState; trackpad: string; fingerprint: TriState; faceUnlock: TriState };
  build: {
    widthMm: string;
    depthMm: string;
    thicknessMm: string;
    weightKg: string;
    materials: string;
    formFactor: string;
    durability: string;
  };
  software: { os: string; preinstalled: string; warranty: string };
  audio: { speakers: string; microphones: string; webcam: string; privacyShutter: TriState };
  extras: LaptopExtraRow[];
}

export interface LaptopDraft {
  brand: string;
  model: string;
  slug: string;
  /** False while the slug follows brand + model automatically. */
  slugEdited: boolean;
  tagline: string;
  launchDate: string;
  published: boolean;
  noindex: boolean;
  imageUrl: string;
  imageAlt: string;
  palette: PaletteKey;
  headline: string;
  specs: LaptopSpecsDraft;
  variants: LaptopVariantRow[];
  colors: ColorRow[];
  stores: StoreRow[];
  priceUpdatedAt: string;
  score: string;
  subScores: Record<LaptopSubScoreKey, string>;
  verdict: string;
  pros: LineRow[];
  cons: LineRow[];
  reviewHtml: string;
  reviewer: string;
  metaTitle: string;
  metaDescription: string;
  ogImageUrl: string;
}

/* ------------------------------------------------------- field registry */

/** Every laptop spec group is a plain object of fields (the extra rows are the only list). */
export type LaptopSpecGroupKey = Exclude<keyof LaptopSpecsDraft, 'extras'>;

export const LAPTOP_SPEC_GROUP_KEYS: readonly LaptopSpecGroupKey[] = [
  'processor',
  'graphics',
  'memory',
  'display',
  'battery',
  'ports',
  'input',
  'build',
  'software',
  'audio',
];

type SpecFieldMap = {
  [G in LaptopSpecGroupKey]: { legend: string; fields: readonly FieldDef<keyof LaptopSpecsDraft[G] & string>[] };
};

const SHORT = LAPTOP_LIMITS.shortText;
const LONG = LAPTOP_LIMITS.longText;

/** Labels, units and limits for every structured spec field, in display order. */
export const LAPTOP_SPEC_FIELDS: SpecFieldMap = {
  processor: {
    legend: 'Processor',
    fields: [
      { name: 'name', label: 'Processor', kind: 'text', max: SHORT, placeholder: 'e.g. Intel Core Ultra 7 155H' },
      { name: 'cores', label: 'Cores and threads', kind: 'text', max: LONG, placeholder: 'e.g. 16 cores, 22 threads' },
      { name: 'boostGhz', label: 'Boost clock (GHz)', kind: 'number', placeholder: 'e.g. 4.8' },
      { name: 'process', label: 'Process', kind: 'text', max: 20, placeholder: 'e.g. 4 nm' },
      { name: 'npuTops', label: 'NPU (TOPS)', kind: 'number', placeholder: 'e.g. 11' },
    ],
  },
  graphics: {
    legend: 'Graphics',
    fields: [
      { name: 'name', label: 'Graphics', kind: 'text', max: SHORT, placeholder: 'e.g. NVIDIA GeForce RTX 4060' },
      { name: 'memoryGb', label: 'Video memory (GB)', kind: 'number', placeholder: 'e.g. 8' },
      { name: 'tgpW', label: 'Graphics power (W)', kind: 'number', placeholder: 'e.g. 105' },
    ],
  },
  memory: {
    legend: 'Memory and storage',
    fields: [
      { name: 'ramType', label: 'RAM type', kind: 'text', max: SHORT, placeholder: 'e.g. LPDDR5X-7467' },
      { name: 'maxRamGb', label: 'Maximum RAM (GB)', kind: 'number', placeholder: 'e.g. 32' },
      { name: 'ramUpgradeable', label: 'Upgradeable RAM', kind: 'yesno' },
      { name: 'storageType', label: 'Storage type', kind: 'text', max: SHORT, placeholder: 'e.g. PCIe 4.0 NVMe SSD' },
      { name: 'storageSlots', label: 'Storage slots', kind: 'text', max: SHORT, placeholder: 'e.g. 1 × M.2 2280' },
    ],
  },
  display: {
    legend: 'Display',
    fields: [
      { name: 'sizeInches', label: 'Screen size (inches)', kind: 'number', placeholder: 'e.g. 14' },
      { name: 'type', label: 'Panel type', kind: 'text', max: SHORT, placeholder: 'e.g. OLED' },
      { name: 'resolution', label: 'Resolution (pixels)', kind: 'text', max: SHORT, placeholder: 'e.g. 2880 × 1800' },
      { name: 'refreshRate', label: 'Refresh rate (Hz)', kind: 'number', placeholder: 'e.g. 120' },
      { name: 'peakBrightness', label: 'Peak brightness (nits)', kind: 'number', placeholder: 'e.g. 500' },
      { name: 'aspectRatio', label: 'Aspect ratio', kind: 'text', max: 12, placeholder: 'e.g. 16:10' },
      { name: 'colorGamut', label: 'Colour gamut', kind: 'text', max: SHORT, placeholder: 'e.g. 100% DCI-P3' },
      { name: 'touch', label: 'Touchscreen', kind: 'yesno' },
    ],
  },
  battery: {
    legend: 'Battery and charging',
    fields: [
      { name: 'capacityWh', label: 'Capacity (Wh)', kind: 'number', placeholder: 'e.g. 75' },
      { name: 'chargerW', label: 'Charger (W)', kind: 'number', placeholder: 'e.g. 65' },
      { name: 'claimedHours', label: 'Claimed battery life (hours)', kind: 'number', placeholder: 'e.g. 18' },
      { name: 'fastCharge', label: 'Fast charging', kind: 'text', max: SHORT, placeholder: 'e.g. 50% in 30 minutes' },
      { name: 'usbCCharging', label: 'Charges over USB-C', kind: 'yesno' },
    ],
  },
  ports: {
    legend: 'Ports and connectivity',
    fields: [
      { name: 'usbC', label: 'USB-C', kind: 'text', max: SHORT, placeholder: 'e.g. 2 × Thunderbolt 4' },
      { name: 'usbA', label: 'USB-A', kind: 'text', max: SHORT, placeholder: 'e.g. 1 × USB-A 3.2 Gen 1' },
      { name: 'hdmi', label: 'HDMI', kind: 'text', max: SHORT, placeholder: 'e.g. HDMI 2.1' },
      { name: 'cardReader', label: 'Card reader', kind: 'text', max: SHORT, placeholder: 'e.g. microSD' },
      { name: 'ethernet', label: 'Ethernet', kind: 'text', max: SHORT, placeholder: 'e.g. Gigabit Ethernet' },
      { name: 'headphoneJack', label: '3.5 mm headphone jack', kind: 'yesno' },
      { name: 'wifi', label: 'Wi-Fi', kind: 'text', max: SHORT, placeholder: 'e.g. Wi-Fi 7' },
      { name: 'bluetooth', label: 'Bluetooth', kind: 'text', max: SHORT, placeholder: 'e.g. 5.4' },
      { name: 'other', label: 'Other ports', kind: 'text', max: LONG, placeholder: 'e.g. Kensington lock slot' },
    ],
  },
  input: {
    legend: 'Keyboard and input',
    fields: [
      { name: 'keyboard', label: 'Keyboard', kind: 'text', max: LONG, placeholder: 'e.g. Backlit, 1.5 mm travel' },
      { name: 'numpad', label: 'Number pad', kind: 'yesno' },
      { name: 'trackpad', label: 'Trackpad', kind: 'text', max: SHORT, placeholder: 'e.g. Glass, haptic' },
      { name: 'fingerprint', label: 'Fingerprint reader', kind: 'yesno' },
      { name: 'faceUnlock', label: 'Face unlock camera', kind: 'yesno' },
    ],
  },
  build: {
    legend: 'Build and weight',
    fields: [
      { name: 'widthMm', label: 'Width (mm)', kind: 'number', placeholder: 'e.g. 312' },
      { name: 'depthMm', label: 'Depth (mm)', kind: 'number', placeholder: 'e.g. 221' },
      { name: 'thicknessMm', label: 'Thickness (mm)', kind: 'number', placeholder: 'e.g. 14.9' },
      { name: 'weightKg', label: 'Weight (kg)', kind: 'number', placeholder: 'e.g. 1.24' },
      { name: 'materials', label: 'Materials', kind: 'text', max: LONG, placeholder: 'e.g. CNC aluminium' },
      { name: 'formFactor', label: 'Form factor', kind: 'text', max: SHORT, placeholder: 'e.g. Clamshell' },
      { name: 'durability', label: 'Durability rating', kind: 'text', max: SHORT, placeholder: 'e.g. MIL-STD-810H' },
    ],
  },
  software: {
    legend: 'Software',
    fields: [
      { name: 'os', label: 'Operating system', kind: 'text', max: SHORT, placeholder: 'e.g. Windows 11 Home' },
      {
        name: 'preinstalled',
        label: 'Preinstalled software',
        kind: 'text',
        max: LONG,
        placeholder: 'e.g. Microsoft 365 trial',
      },
      { name: 'warranty', label: 'Warranty', kind: 'text', max: SHORT, placeholder: 'e.g. 1 year onsite' },
    ],
  },
  audio: {
    legend: 'Audio and webcam',
    fields: [
      { name: 'speakers', label: 'Speakers', kind: 'text', max: SHORT, placeholder: 'e.g. Quad speakers, Dolby Atmos' },
      { name: 'microphones', label: 'Microphones', kind: 'text', max: SHORT, placeholder: 'e.g. Dual-array' },
      { name: 'webcam', label: 'Webcam', kind: 'text', max: SHORT, placeholder: 'e.g. 1080p with IR' },
      { name: 'privacyShutter', label: 'Webcam privacy shutter', kind: 'yesno' },
    ],
  },
};

export type LaptopListPath = 'specs.extras' | 'variants' | 'colors' | 'stores' | 'pros' | 'cons';

const LIST_PATHS: readonly LaptopListPath[] = ['specs.extras', 'variants', 'colors', 'stores', 'pros', 'cons'];

/** Maximum rows per list (the schema's limits). */
export const LAPTOP_LIST_LIMITS: Record<LaptopListPath, number> = {
  'specs.extras': LAPTOP_LIMITS.extras,
  variants: LAPTOP_LIMITS.variants,
  colors: LAPTOP_LIMITS.colors,
  stores: LAPTOP_LIMITS.stores,
  pros: LAPTOP_LIMITS.listItems,
  cons: LAPTOP_LIMITS.listItems,
};

const ROW_LABELS: Record<LaptopListPath, { item: string; list: string; fields: Record<string, string> }> = {
  'specs.extras': {
    item: 'Extra row',
    list: 'Extra rows',
    fields: { group: 'section', label: 'name', value: 'value' },
  },
  variants: {
    item: 'Configuration',
    list: 'Configurations',
    fields: { processor: 'processor', graphics: 'graphics', ramGb: 'RAM', storageGb: 'storage', price: 'launch price' },
  },
  colors: { item: 'Colour', list: 'Colours', fields: { name: 'name', hex: 'swatch' } },
  stores: { item: 'Store link', list: 'Store links', fields: { store: 'store name', url: 'link', price: 'price' } },
  pros: { item: 'Pro', list: 'Pros', fields: {} },
  cons: { item: 'Con', list: 'Cons', fields: {} },
};

const TOP_LABELS: Record<string, string> = {
  form: 'Form',
  brand: 'Brand',
  model: 'Model',
  slug: 'URL slug',
  tagline: 'Tagline',
  launchDate: 'Launch date',
  published: 'Published',
  noindex: 'Hide from search engines',
  imageUrl: 'Photo address',
  imageAlt: 'Photo description',
  palette: 'Poster colours',
  headline: 'Band headline',
  specs: 'Specifications',
  priceUpdatedAt: 'Prices checked on',
  score: 'Overall score',
  subScores: 'Sub-scores',
  verdict: 'Verdict',
  reviewHtml: 'Full review',
  reviewer: 'Reviewer',
  metaTitle: 'SEO title',
  metaDescription: 'Meta description',
  ogImageUrl: 'Share image address',
};

const isSpecGroupKey = (value: string): value is LaptopSpecGroupKey =>
  (LAPTOP_SPEC_GROUP_KEYS as readonly string[]).includes(value);

function listOf(path: string): LaptopListPath | undefined {
  return LIST_PATHS.find((list) => path === list || path.startsWith(`${list}.`));
}

function rowsOf(draft: LaptopDraft, list: LaptopListPath): readonly { key: string }[] {
  return list === 'specs.extras' ? draft.specs.extras : draft[list];
}

/** Human name of a field for the error summary: "Display: Screen size (inches)", "Configuration 2: launch price". */
export function laptopFieldLabel(path: string, draft: LaptopDraft): string {
  const top = TOP_LABELS[path];
  if (top) return top;
  const [first, second = '', third = ''] = path.split('.');
  if (first === 'specs' && isSpecGroupKey(second)) {
    const group = LAPTOP_SPEC_FIELDS[second];
    const field = group.fields.find((def) => def.name === third);
    return field ? `${group.legend}: ${field.label}` : group.legend;
  }
  if (first === 'subScores' && (LAPTOP_SUB_SCORE_KEYS as readonly string[]).includes(second)) {
    return `${LAPTOP_SUB_SCORE_LABELS[second as LaptopSubScoreKey]} sub-score`;
  }
  const list = listOf(path);
  if (list) {
    const labels = ROW_LABELS[list];
    if (path === list) return labels.list;
    const [key = '', field = ''] = path.slice(list.length + 1).split('.');
    const index = rowsOf(draft, list).findIndex((row) => row.key === key);
    const item = index >= 0 ? `${labels.item} ${index + 1}` : labels.item;
    const fieldName = labels.fields[field];
    return fieldName ? `${item}: ${fieldName}` : item;
  }
  return path;
}

/** Field errors in the order the fields appear on the form. */
export function laptopErrorSummary(errors: FieldErrors, draft: LaptopDraft): ErrorSummaryItem[] {
  return Object.entries(errors)
    .map(([path, message]) => ({ path, message, label: laptopFieldLabel(path, draft), section: sectionOf(path) }))
    .sort((a, b) => SECTION_ORDER.indexOf(a.section) - SECTION_ORDER.indexOf(b.section));
}

/* --------------------------------------------------------- empty values */

export const blankLaptopExtra = (key: string): LaptopExtraRow => ({ key, group: 'other', label: '', value: '' });
export const blankLaptopVariant = (key: string): LaptopVariantRow => ({
  key,
  processor: '',
  graphics: '',
  ramGb: '',
  storageGb: '',
  price: '',
});

function emptySpecs(): LaptopSpecsDraft {
  return {
    processor: { name: '', cores: '', boostGhz: '', process: '', npuTops: '' },
    graphics: { name: '', memoryGb: '', tgpW: '' },
    memory: { ramType: '', maxRamGb: '', ramUpgradeable: '', storageType: '', storageSlots: '' },
    display: {
      sizeInches: '',
      type: '',
      resolution: '',
      refreshRate: '',
      peakBrightness: '',
      aspectRatio: '',
      colorGamut: '',
      touch: '',
    },
    battery: { capacityWh: '', chargerW: '', claimedHours: '', fastCharge: '', usbCCharging: '' },
    ports: {
      usbC: '',
      usbA: '',
      hdmi: '',
      cardReader: '',
      ethernet: '',
      headphoneJack: '',
      wifi: '',
      bluetooth: '',
      other: '',
    },
    input: { keyboard: '', numpad: '', trackpad: '', fingerprint: '', faceUnlock: '' },
    build: { widthMm: '', depthMm: '', thicknessMm: '', weightKg: '', materials: '', formFactor: '', durability: '' },
    software: { os: '', preinstalled: '', warranty: '' },
    audio: { speakers: '', microphones: '', webcam: '', privacyShutter: '' },
    extras: [],
  };
}

const emptySubScores = (): Record<LaptopSubScoreKey, string> =>
  Object.fromEntries(LAPTOP_SUB_SCORE_KEYS.map((key) => [key, ''])) as Record<LaptopSubScoreKey, string>;

export function emptyLaptopDraft(): LaptopDraft {
  return {
    brand: '',
    model: '',
    slug: '',
    slugEdited: false,
    tagline: '',
    launchDate: '',
    published: false,
    noindex: false,
    imageUrl: '',
    imageAlt: '',
    palette: DEFAULT_PALETTE,
    headline: '',
    specs: emptySpecs(),
    variants: [],
    colors: [],
    stores: [],
    priceUpdatedAt: '',
    score: '',
    subScores: emptySubScores(),
    verdict: '',
    pros: [],
    cons: [],
    reviewHtml: '',
    reviewer: '',
    metaTitle: '',
    metaDescription: '',
    ogImageUrl: '',
  };
}

/* ------------------------------------------------- record <-> draft */

const str = (value: number | string | null | undefined): string =>
  value === null || value === undefined ? '' : String(value);
const tri = (value: boolean | undefined): TriState => (value === undefined ? '' : value ? 'yes' : 'no');
/** "2023-02-17T00:00:00.000Z" → "2023-02-17" (dates are stored at UTC midnight). */
const day = (iso: string | null): string => (iso ? iso.slice(0, 10) : '');

/** The edit form's starting values. Row keys are r0, r1… so server and browser render the same ids. */
export function laptopDraftFromRecord(record: AdminLaptopRecord): LaptopDraft {
  const { specs } = record;
  const draft = emptyLaptopDraft();
  for (const group of LAPTOP_SPEC_GROUP_KEYS) {
    const stored = (specs[group] ?? {}) as Record<string, unknown>;
    const target = draft.specs[group] as Record<string, string>;
    for (const field of LAPTOP_SPEC_FIELDS[group].fields) {
      const value = stored[field.name];
      target[field.name] =
        field.kind === 'yesno'
          ? tri(typeof value === 'boolean' ? value : undefined)
          : str(typeof value === 'number' || typeof value === 'string' ? value : undefined);
    }
  }
  return {
    ...draft,
    brand: record.brand,
    model: record.model,
    slug: record.slug,
    slugEdited: true,
    tagline: str(record.tagline),
    launchDate: day(record.launchDate),
    published: record.published,
    noindex: record.noindex,
    imageUrl: str(record.imageUrl),
    imageAlt: str(record.imageAlt),
    palette: isPaletteKey(record.palette) ? record.palette : DEFAULT_PALETTE,
    headline: str(record.headline),
    specs: {
      ...draft.specs,
      extras: (specs.extras ?? []).map((extra, index) => ({ key: `r${index}`, ...extra })),
    },
    variants: record.variants.map((variant, index) => ({
      key: `r${index}`,
      processor: str(variant.processor),
      graphics: str(variant.graphics),
      ramGb: str(variant.ramGb),
      storageGb: str(variant.storageGb),
      price: str(variant.price),
    })),
    colors: record.colors.map((color, index) => ({ key: `r${index}`, name: color.name, hex: color.hex })),
    stores: record.stores.map((store, index) => ({
      key: `r${index}`,
      store: store.store,
      url: store.url,
      price: str(store.price),
    })),
    priceUpdatedAt: day(record.priceUpdatedAt),
    score: str(record.score),
    subScores: Object.fromEntries(LAPTOP_SUB_SCORE_KEYS.map((key) => [key, str(record.subScores[key])])) as Record<
      LaptopSubScoreKey,
      string
    >,
    verdict: str(record.verdict),
    pros: record.pros.map((text, index) => ({ key: `r${index}`, text })),
    cons: record.cons.map((text, index) => ({ key: `r${index}`, text })),
    reviewHtml: str(record.reviewHtml),
    reviewer: str(record.reviewer),
    metaTitle: str(record.metaTitle),
    metaDescription: str(record.metaDescription),
    ogImageUrl: str(record.ogImageUrl),
  };
}

/** The slug brand + model would get: '' until either is typed, and '' for a name with no Latin letters or digits. */
export function laptopAutoSlug(draft: Pick<LaptopDraft, 'brand' | 'model'>): string {
  const name = laptopName(draft.brand, draft.model);
  if (!name) return '';
  const slug = laptopSlug(draft.brand, draft.model);
  return slug === 'post' && !/post/i.test(name) ? '' : slug;
}

/** The slug that will be saved: the typed one once edited, otherwise the automatic one. */
export function laptopEffectiveSlug(draft: LaptopDraft): string {
  return draft.slugEdited ? draft.slug.trim() : laptopAutoSlug(draft);
}

/* ------------------------------------------------------- draft → input */

/** True when a row has nothing typed in it, so saving skips it instead of reporting errors. */
export function isBlankLaptopRow(list: LaptopListPath, row: object): boolean {
  const r = row as Record<string, string>;
  switch (list) {
    case 'specs.extras':
      return blank(r.label ?? '') && blank(r.value ?? '');
    case 'variants':
      return [r.processor, r.graphics, r.ramGb, r.storageGb, r.price].every((v) => blank(v ?? ''));
    case 'colors':
      return blank(r.name ?? '') && (r.hex ?? '').toLowerCase() === DEFAULT_BODY_HEX;
    case 'stores':
      return [r.store, r.url, r.price].every((v) => blank(v ?? ''));
    default:
      return blank(r.text ?? '');
  }
}

/** Payload index → row key, per list, for {@link remapLaptopErrorPaths}. */
export type LaptopRowMap = Partial<Record<LaptopListPath, string[]>>;

function keep<T extends { key: string }>(list: LaptopListPath, rows: readonly T[], rowMap: LaptopRowMap): T[] {
  const kept = rows.filter((row) => !isBlankLaptopRow(list, row));
  rowMap[list] = kept.map((row) => row.key);
  return kept;
}

/**
 * The save payload for `saveLaptopAction`. Blank fields and blank rows are
 * left out; numbers stay text where the schema parses them itself, and become
 * numbers where it does not (RAM, storage, score).
 */
export function laptopDraftToInput(draft: LaptopDraft): { input: Record<string, unknown>; rowMap: LaptopRowMap } {
  const rowMap: LaptopRowMap = {};

  const specs: Record<string, unknown> = {};
  for (const group of LAPTOP_SPEC_GROUP_KEYS) {
    const values = draft.specs[group] as Record<string, string>;
    const section: Record<string, unknown> = {};
    for (const field of LAPTOP_SPEC_FIELDS[group].fields) {
      const value = values[field.name] ?? '';
      if (field.kind === 'yesno') {
        if (value === 'yes' || value === 'no') section[field.name] = value === 'yes';
      } else if (!blank(value)) {
        section[field.name] = value.trim();
      }
    }
    if (Object.keys(section).length > 0) specs[group] = section;
  }
  const extras = keep('specs.extras', draft.specs.extras, rowMap);
  if (extras.length > 0) {
    specs.extras = extras.map((row) => ({ group: row.group, label: row.label.trim(), value: row.value.trim() }));
  }

  const subScores = withoutBlanks(
    Object.fromEntries(LAPTOP_SUB_SCORE_KEYS.map((key) => [key, text(draft.subScores[key])])),
  );

  const input = withoutBlanks({
    brand: draft.brand.trim(),
    model: draft.model.trim(),
    slug: text(laptopEffectiveSlug(draft)),
    tagline: text(draft.tagline),
    published: draft.published,
    launchDate: text(draft.launchDate),
    imageUrl: text(draft.imageUrl),
    imageAlt: text(draft.imageUrl) ? text(draft.imageAlt) : undefined,
    palette: draft.palette,
    headline: text(draft.headline),
    specs,
    variants: keep('variants', draft.variants, rowMap).map((row) =>
      withoutBlanks({
        processor: text(row.processor),
        graphics: text(row.graphics),
        ramGb: numberOrText(row.ramGb),
        storageGb: numberOrText(row.storageGb),
        price: money(row.price),
      }),
    ),
    colors: keep('colors', draft.colors, rowMap).map((row) => ({ name: row.name.trim(), hex: row.hex })),
    stores: keep('stores', draft.stores, rowMap).map((row) =>
      withoutBlanks({ store: row.store.trim(), url: row.url.trim(), price: money(row.price) }),
    ),
    priceUpdatedAt: text(draft.priceUpdatedAt),
    score: blank(draft.score) ? undefined : numberOrText(draft.score),
    subScores,
    verdict: text(draft.verdict),
    pros: keep('pros', draft.pros, rowMap).map((row) => row.text.trim()),
    cons: keep('cons', draft.cons, rowMap).map((row) => row.text.trim()),
    reviewHtml: isBlankHtml(draft.reviewHtml) ? undefined : draft.reviewHtml,
    reviewer: text(draft.reviewer),
    metaTitle: text(draft.metaTitle),
    metaDescription: text(draft.metaDescription),
    ogImageUrl: text(draft.ogImageUrl),
    noindex: draft.noindex,
  });
  return { input, rowMap };
}

/** Rewrites `variants.2.price` (payload index) to `variants.<row key>.price`. */
export function remapLaptopErrorPaths(errors: FieldErrors, rowMap: LaptopRowMap): FieldErrors {
  const out: FieldErrors = {};
  for (const [path, message] of Object.entries(errors)) {
    out[remapPath(path, rowMap)] ??= message;
  }
  return out;
}

function remapPath(path: string, rowMap: LaptopRowMap): string {
  const list = listOf(path);
  if (!list || path === list) return path;
  const [index = '', ...rest] = path.slice(list.length + 1).split('.');
  const key = /^\d+$/.test(index) ? rowMap[list]?.[Number(index)] : undefined;
  return key === undefined ? path : [list, key, ...rest].join('.');
}

/* ------------------------------------------------------ live previews */

/** The specs as the page would read them, from whatever is typed so far (unparseable numbers are skipped). */
export function previewLaptopSpecs(draft: LaptopDraft): LaptopSpecs {
  const specs: Record<string, unknown> = {};
  for (const group of LAPTOP_SPEC_GROUP_KEYS) {
    const values = draft.specs[group] as Record<string, string>;
    const section: Record<string, unknown> = {};
    for (const field of LAPTOP_SPEC_FIELDS[group].fields) {
      const value = values[field.name] ?? '';
      if (field.kind === 'number') {
        const number = looseNumber(value);
        if (number !== undefined) section[field.name] = number;
      } else if (field.kind === 'yesno') {
        if (value) section[field.name] = value === 'yes';
      } else if (!blank(value)) {
        section[field.name] = value.trim();
      }
    }
    if (Object.keys(section).length > 0) specs[group] = section;
  }
  return specs as LaptopSpecs;
}

/** The configurations as the page would read them, for the previews (rows without RAM and storage are skipped). */
export function previewLaptopVariants(draft: LaptopDraft): LaptopVariant[] {
  return draft.variants.flatMap((row): LaptopVariant[] => {
    const ramGb = looseNumber(row.ramGb);
    const storageGb = looseNumber(row.storageGb);
    if (ramGb === undefined || storageGb === undefined) return [];
    const price = looseNumber(row.price);
    return [
      {
        ramGb,
        storageGb,
        ...(price !== undefined ? { price } : {}),
        ...(text(row.processor) ? { processor: row.processor.trim() } : {}),
        ...(text(row.graphics) ? { graphics: row.graphics.trim() } : {}),
      },
    ];
  });
}

/** The "from ₹…" price the page would show, from what is typed so far. */
export function previewLaptopPriceFrom(draft: LaptopDraft): number | null {
  const variants = draft.variants.flatMap((row): LaptopVariant[] => {
    const price = looseNumber(row.price);
    return price === undefined
      ? []
      : [{ ramGb: looseNumber(row.ramGb) ?? 0, storageGb: looseNumber(row.storageGb) ?? 0, price }];
  });
  const stores = draft.stores.flatMap((row): StoreLink[] => {
    const price = looseNumber(row.price);
    return price === undefined ? [] : [{ store: row.store, url: row.url, price }];
  });
  return lowestPrice(variants, stores);
}

/** The score the page would show (1–10, one decimal), or null. */
export function previewLaptopScore(draft: LaptopDraft): number | null {
  const score = looseNumber(draft.score);
  return score !== undefined && score >= 1 && score <= 10 ? Math.round(score * 10) / 10 : null;
}

/* ------------------------------------------------------- section counts */

const filled = (values: readonly string[]): number => values.filter((value) => !blank(value)).length;

/** How many fields of a section hold a value, shown on the collapsed section. */
export function countLaptopFilled(draft: LaptopDraft, section: SectionId): number {
  switch (section) {
    case 'basics':
      return filled([draft.brand, draft.model, draft.tagline, draft.launchDate]);
    case 'look':
      return filled([draft.imageUrl, draft.imageAlt, draft.headline]);
    case 'specs': {
      let count = 0;
      for (const group of LAPTOP_SPEC_GROUP_KEYS) count += filled(Object.values(draft.specs[group]) as string[]);
      count += draft.specs.extras.filter((row) => !isBlankLaptopRow('specs.extras', row)).length;
      return count;
    }
    case 'prices':
      return (
        draft.variants.filter((row) => !isBlankLaptopRow('variants', row)).length +
        draft.colors.filter((row) => !isBlankLaptopRow('colors', row)).length +
        draft.stores.filter((row) => !isBlankLaptopRow('stores', row)).length +
        filled([draft.priceUpdatedAt])
      );
    case 'review':
      return (
        filled([draft.score, draft.verdict, draft.reviewer, ...Object.values(draft.subScores)]) +
        draft.pros.filter((row) => !blank(row.text)).length +
        draft.cons.filter((row) => !blank(row.text)).length +
        (isBlankHtml(draft.reviewHtml) ? 0 : 1)
      );
    case 'seo':
      return filled([draft.metaTitle, draft.metaDescription, draft.ogImageUrl]);
    default:
      return 0;
  }
}

/* ------------------------------------------------------------- AI fill */

type GroupFill = { [G in LaptopSpecGroupKey]?: Partial<LaptopSpecsDraft[G]> };

/** Form values found in a spec sheet. Only filled values are present. */
export interface LaptopDraftFill {
  brand?: string;
  model?: string;
  launchDate?: string;
  specs: GroupFill & { extras?: Omit<LaptopExtraRow, 'key'>[] };
  variants?: Omit<LaptopVariantRow, 'key'>[];
  colors?: Omit<ColorRow, 'key'>[];
}

/** Validated AI facts → form strings. */
export function laptopFactsToDraftFill(facts: ExtractedLaptopFacts): LaptopDraftFill {
  const fill: LaptopDraftFill = { specs: {} };
  if (facts.brand) fill.brand = facts.brand;
  if (facts.model) fill.model = facts.model;
  if (facts.launchDate) fill.launchDate = facts.launchDate;

  for (const group of LAPTOP_SPEC_GROUP_KEYS) {
    const stored = facts.specs[group] as Record<string, unknown> | undefined;
    if (!stored) continue;
    const section: Record<string, string> = {};
    for (const field of LAPTOP_SPEC_FIELDS[group].fields) {
      const value = stored[field.name];
      if (typeof value === 'boolean') section[field.name] = value ? 'yes' : 'no';
      else if (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) {
        section[field.name] = String(value);
      }
    }
    if (Object.keys(section).length > 0) (fill.specs as Record<string, unknown>)[group] = section;
  }
  if (facts.specs.extras?.length) {
    fill.specs.extras = facts.specs.extras.map(({ group, label, value }) => ({ group, label, value }));
  }
  if (facts.variants.length > 0) {
    fill.variants = facts.variants.map((variant) => ({
      processor: variant.processor ?? '',
      graphics: variant.graphics ?? '',
      ramGb: String(variant.ramGb),
      storageGb: String(variant.storageGb),
      price: str(variant.price),
    }));
  }
  if (facts.colors.length > 0) fill.colors = facts.colors.map(({ name, hex }) => ({ name, hex }));
  return fill;
}

/** How many form values a fill would set (shown before merging). */
export function countLaptopFill(fill: LaptopDraftFill): number {
  let count = [fill.brand, fill.model, fill.launchDate].filter(Boolean).length;
  for (const group of LAPTOP_SPEC_GROUP_KEYS) count += Object.keys(fill.specs[group] ?? {}).length;
  count += fill.specs.extras?.length ?? 0;
  count += fill.variants?.length ?? 0;
  count += fill.colors?.length ?? 0;
  return count;
}

export interface LaptopFillResult {
  draft: LaptopDraft;
  /** Values written into the form. */
  changes: FillChange[];
  /** Labels of fields that already had a different value and were left alone. */
  kept: string[];
}

function listSummary(list: LaptopListPath, rows: readonly Record<string, string>[]): string {
  switch (list) {
    case 'variants':
      return rows
        .map((row) => {
          const price = looseNumber(row.price ?? '');
          const chip = [row.processor, row.graphics].filter((v) => v && v.trim() !== '').join(' · ');
          return `${chip ? `${chip} · ` : ''}${row.ramGb} GB + ${row.storageGb} GB${price ? ` (${formatInr(price)})` : ''}`;
        })
        .join(', ');
    case 'colors':
      return rows.map((row) => row.name).join(', ');
    default:
      return rows.map((row) => `${row.label}: ${row.value}`).join('; ');
  }
}

/**
 * Merges AI values into the form. Empty fields are filled; fields that
 * already hold a value are kept unless `overwrite` is set. Brand and model are
 * only ever filled when empty: they name the laptop being edited. Lists are
 * replaced as a whole, and only when empty (or with `overwrite`).
 */
export function mergeLaptopAiFill(
  draft: LaptopDraft,
  fill: LaptopDraftFill,
  { overwrite, makeKey }: { overwrite: boolean; makeKey: () => string },
): LaptopFillResult {
  const next: LaptopDraft = {
    ...draft,
    specs: {
      ...draft.specs,
      ...Object.fromEntries(LAPTOP_SPEC_GROUP_KEYS.map((group) => [group, { ...draft.specs[group] }])),
    } as LaptopSpecsDraft,
  };
  const changes: FillChange[] = [];
  const kept: string[] = [];

  const scalar = (
    path: string,
    current: string,
    value: string | undefined,
    apply: (v: string) => void,
    force = overwrite,
  ): void => {
    if (value === undefined || value.trim() === '' || sameValue(value, current)) return;
    if (current.trim() !== '' && !force) {
      kept.push(laptopFieldLabel(path, next));
      return;
    }
    apply(value);
    changes.push({
      path,
      label: laptopFieldLabel(path, next),
      value: YES_NO[value] ?? value,
      section: sectionOf(path),
    });
  };

  scalar('brand', next.brand, fill.brand, (v) => (next.brand = v), false);
  scalar('model', next.model, fill.model, (v) => (next.model = v), false);
  scalar('launchDate', next.launchDate, fill.launchDate, (v) => (next.launchDate = v));

  for (const group of LAPTOP_SPEC_GROUP_KEYS) {
    const values = fill.specs[group] as Record<string, string> | undefined;
    if (!values) continue;
    const target = next.specs[group] as Record<string, string>;
    for (const field of LAPTOP_SPEC_FIELDS[group].fields) {
      scalar(
        `specs.${group}.${field.name}`,
        target[field.name] ?? '',
        values[field.name],
        (v) => (target[field.name] = v),
      );
    }
  }

  const replaceList = <T extends { key: string }>(
    list: LaptopListPath,
    current: readonly T[],
    rows: readonly Omit<T, 'key'>[] | undefined,
    apply: (rows: T[]) => void,
  ): void => {
    if (!rows || rows.length === 0) return;
    if (current.some((row) => !isBlankLaptopRow(list, row)) && !overwrite) {
      kept.push(ROW_LABELS[list].list);
      return;
    }
    const withKeys = rows.slice(0, LAPTOP_LIST_LIMITS[list]).map((row) => ({ ...row, key: makeKey() }) as T);
    apply(withKeys);
    changes.push({
      path: list,
      label: ROW_LABELS[list].list,
      value: listSummary(list, withKeys as unknown as Record<string, string>[]),
      section: sectionOf(list),
    });
  };

  replaceList('specs.extras', next.specs.extras, fill.specs.extras, (rows) => (next.specs.extras = rows));
  replaceList('variants', next.variants, fill.variants, (rows) => (next.variants = rows));
  replaceList('colors', next.colors, fill.colors, (rows) => (next.colors = rows));

  return { draft: next, changes, kept };
}

/** Options for the extra-row section select, in page order. */
export const LAPTOP_SPEC_GROUP_OPTIONS = LAPTOP_SPEC_GROUPS.map((group) => ({
  value: group,
  label: LAPTOP_SPEC_GROUP_LABELS[group],
}));

/* ------------------------------------------------------ draft updates */

/** Props every form section receives. `update` takes a function of the latest draft. */
export interface LaptopDraftProps {
  draft: LaptopDraft;
  update: (change: (draft: LaptopDraft) => LaptopDraft) => void;
  errors: FieldErrors;
}

export interface LaptopListRowTypes {
  'specs.extras': LaptopExtraRow;
  variants: LaptopVariantRow;
  colors: ColorRow;
  stores: StoreRow;
  pros: LineRow;
  cons: LineRow;
}

/** Sets one structured spec field, e.g. specs.display.sizeInches. */
export function setLaptopSpecField<G extends LaptopSpecGroupKey>(
  draft: LaptopDraft,
  group: G,
  name: keyof LaptopSpecsDraft[G] & string,
  value: string,
): LaptopDraft {
  return { ...draft, specs: { ...draft.specs, [group]: { ...draft.specs[group], [name]: value } } };
}

/** Replaces one list's rows. */
export function updateLaptopList<L extends LaptopListPath>(
  draft: LaptopDraft,
  list: L,
  change: (rows: LaptopListRowTypes[L][]) => LaptopListRowTypes[L][],
): LaptopDraft {
  if (list === 'specs.extras') {
    return {
      ...draft,
      specs: { ...draft.specs, extras: change(draft.specs.extras as LaptopListRowTypes[L][]) as LaptopExtraRow[] },
    };
  }
  const field = list as Exclude<LaptopListPath, 'specs.extras'>;
  return { ...draft, [field]: change(draft[field] as LaptopListRowTypes[L][]) } as LaptopDraft;
}

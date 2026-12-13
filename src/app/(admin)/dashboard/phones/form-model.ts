import type { AdminPhoneRecord } from '@/lib/phones/admin';
import type { ExtractedPhoneFacts } from '@/lib/phones/ai';
import { DEFAULT_BODY_HEX, formatInr, lowestPrice, phoneName, phoneSlug, rearCameras } from '@/lib/phones/format';
import { DEFAULT_PALETTE, isPaletteKey, type PaletteKey } from '@/lib/phones/palettes';
import {
  CAMERA_ROLE_LABELS,
  CAMERA_ROLES,
  PHONE_LIMITS,
  SPEC_GROUP_LABELS,
  SPEC_GROUPS,
  SUB_SCORE_KEYS,
  SUB_SCORE_LABELS,
  type CameraRole,
  type CameraSpec,
  type PhoneSpecs,
  type SpecGroupId,
  type StoreLink,
  type SubScoreKey,
  type Variant,
} from '@/lib/phones/types';

/**
 * The phone form's model (ADR-016): pure functions shared by the client form
 * and the Server Actions, tested in tests/unit/phones-admin.test.ts.
 *
 * The form edits a {@link PhoneDraft}: every input is a string, exactly as
 * typed, so nothing jumps while the admin types. {@link draftToInput} turns it
 * into the payload `phoneInputSchema` validates on the server. List rows carry
 * a stable `key`, so an error on `variants.2.price` can be shown on the right
 * row even after rows are added or removed ({@link remapErrorPaths}).
 */

/* ------------------------------------------------------------------ types */

export type TriState = '' | 'yes' | 'no';

export interface CameraRow {
  key: string;
  role: CameraRole | '';
  megapixels: string;
  aperture: string;
  zoom: string;
  features: string;
}

export interface ExtraRow {
  key: string;
  group: SpecGroupId | '';
  label: string;
  value: string;
}

export interface VariantRow {
  key: string;
  ramGb: string;
  storageGb: string;
  price: string;
}

export interface ColorRow {
  key: string;
  name: string;
  hex: string;
}

export interface StoreRow {
  key: string;
  store: string;
  url: string;
  price: string;
}

export interface LineRow {
  key: string;
  text: string;
}

export interface SpecsDraft {
  display: {
    sizeInches: string;
    type: string;
    resolution: string;
    refreshRate: string;
    peakBrightness: string;
    protection: string;
  };
  performance: { chipset: string; cpu: string; gpu: string; process: string };
  video: { rear: string; front: string };
  battery: { capacityMah: string; wiredW: string; wirelessW: string; reverseW: string };
  build: {
    heightMm: string;
    widthMm: string;
    thicknessMm: string;
    weightG: string;
    materials: string;
    ipRating: string;
  };
  software: { os: string; updates: string };
  connectivity: { network: string; wifi: string; bluetooth: string; nfc: TriState; usb: string; sim: string };
  audio: { speakers: string; headphoneJack: TriState };
  sensors: string;
  cameras: CameraRow[];
  extras: ExtraRow[];
}

export interface PhoneDraft {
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
  specs: SpecsDraft;
  variants: VariantRow[];
  colors: ColorRow[];
  stores: StoreRow[];
  priceUpdatedAt: string;
  score: string;
  subScores: Record<SubScoreKey, string>;
  verdict: string;
  pros: LineRow[];
  cons: LineRow[];
  reviewHtml: string;
  reviewer: string;
  metaTitle: string;
  metaDescription: string;
  ogImageUrl: string;
}

/** Errors keyed by field path: `brand`, `specs.display.sizeInches`, `variants.<row key>.price`. */
export type FieldErrors = Record<string, string>;

export type SectionId = 'basics' | 'ai' | 'look' | 'specs' | 'prices' | 'review' | 'seo';

export const SECTION_ORDER: readonly SectionId[] = ['basics', 'ai', 'look', 'specs', 'prices', 'review', 'seo'];

export const SECTION_TITLES: Record<SectionId, string> = {
  basics: 'Basics',
  ai: 'Quick fill with AI',
  look: 'Look',
  specs: 'Specifications',
  prices: 'Variants, colours and prices',
  review: 'Review',
  seo: 'Search and sharing',
};

/* ------------------------------------------------------- field registry */

/** The spec groups that are plain objects of fields (cameras, extras and sensors are handled on their own). */
export type SpecGroupKey =
  'display' | 'performance' | 'video' | 'battery' | 'build' | 'software' | 'connectivity' | 'audio';

export const SPEC_GROUP_KEYS: readonly SpecGroupKey[] = [
  'display',
  'performance',
  'video',
  'battery',
  'build',
  'software',
  'connectivity',
  'audio',
];

export interface FieldDef<N extends string = string> {
  name: N;
  /** Visible label; numeric fields carry their unit, e.g. "Screen size (inches)". */
  label: string;
  kind: 'text' | 'number' | 'yesno';
  /** maxLength for text inputs (the schema's limit). */
  max?: number;
  placeholder?: string;
}

type SpecFieldMap = {
  [G in SpecGroupKey]: { legend: string; fields: readonly FieldDef<keyof SpecsDraft[G] & string>[] };
};

const SHORT = PHONE_LIMITS.shortText;
const LONG = PHONE_LIMITS.longText;

/** Labels, units and limits for every structured spec field, in display order. */
export const SPEC_FIELDS: SpecFieldMap = {
  display: {
    legend: 'Display',
    fields: [
      { name: 'sizeInches', label: 'Screen size (inches)', kind: 'number', placeholder: 'e.g. 6.8' },
      { name: 'type', label: 'Panel type', kind: 'text', max: SHORT, placeholder: 'e.g. Dynamic AMOLED 2X' },
      { name: 'resolution', label: 'Resolution (pixels)', kind: 'text', max: SHORT, placeholder: 'e.g. 1440 × 3088' },
      { name: 'refreshRate', label: 'Refresh rate (Hz)', kind: 'number', placeholder: 'e.g. 120' },
      { name: 'peakBrightness', label: 'Peak brightness (nits)', kind: 'number', placeholder: 'e.g. 1750' },
      {
        name: 'protection',
        label: 'Glass protection',
        kind: 'text',
        max: SHORT,
        placeholder: 'e.g. Gorilla Glass Victus 2',
      },
    ],
  },
  performance: {
    legend: 'Performance',
    fields: [
      { name: 'chipset', label: 'Chipset', kind: 'text', max: SHORT, placeholder: 'e.g. Snapdragon 8 Gen 2' },
      { name: 'cpu', label: 'CPU', kind: 'text', max: LONG, placeholder: 'e.g. Octa-core, up to 3.36 GHz' },
      { name: 'gpu', label: 'GPU', kind: 'text', max: SHORT, placeholder: 'e.g. Adreno 740' },
      { name: 'process', label: 'Process', kind: 'text', max: 20, placeholder: 'e.g. 4 nm' },
    ],
  },
  video: {
    legend: 'Video',
    fields: [
      {
        name: 'rear',
        label: 'Rear camera video',
        kind: 'text',
        max: SHORT,
        placeholder: 'e.g. 8K at 30 fps, 4K at 60 fps',
      },
      { name: 'front', label: 'Front camera video', kind: 'text', max: SHORT, placeholder: 'e.g. 4K at 60 fps' },
    ],
  },
  battery: {
    legend: 'Battery and charging',
    fields: [
      { name: 'capacityMah', label: 'Capacity (mAh)', kind: 'number', placeholder: 'e.g. 5000' },
      { name: 'wiredW', label: 'Wired charging (W)', kind: 'number', placeholder: 'e.g. 45' },
      { name: 'wirelessW', label: 'Wireless charging (W)', kind: 'number', placeholder: 'e.g. 15' },
      { name: 'reverseW', label: 'Reverse wireless charging (W)', kind: 'number', placeholder: 'e.g. 4.5' },
    ],
  },
  build: {
    legend: 'Design and build',
    fields: [
      { name: 'heightMm', label: 'Height (mm)', kind: 'number', placeholder: 'e.g. 163.4' },
      { name: 'widthMm', label: 'Width (mm)', kind: 'number', placeholder: 'e.g. 78.1' },
      { name: 'thicknessMm', label: 'Thickness (mm)', kind: 'number', placeholder: 'e.g. 8.9' },
      { name: 'weightG', label: 'Weight (g)', kind: 'number', placeholder: 'e.g. 234' },
      {
        name: 'materials',
        label: 'Materials',
        kind: 'text',
        max: LONG,
        placeholder: 'e.g. Glass back, aluminium frame',
      },
      { name: 'ipRating', label: 'Water and dust rating', kind: 'text', max: 20, placeholder: 'e.g. IP68' },
    ],
  },
  software: {
    legend: 'Software',
    fields: [
      { name: 'os', label: 'Operating system', kind: 'text', max: SHORT, placeholder: 'e.g. Android 14, One UI 6' },
      {
        name: 'updates',
        label: 'Update promise',
        kind: 'text',
        max: LONG,
        placeholder: 'e.g. 4 OS upgrades, 5 years of security updates',
      },
    ],
  },
  connectivity: {
    legend: 'Connectivity',
    fields: [
      { name: 'network', label: 'Network', kind: 'text', max: SHORT, placeholder: 'e.g. 5G' },
      { name: 'wifi', label: 'Wi-Fi', kind: 'text', max: SHORT, placeholder: 'e.g. Wi-Fi 7' },
      { name: 'bluetooth', label: 'Bluetooth', kind: 'text', max: SHORT, placeholder: 'e.g. 5.3' },
      { name: 'nfc', label: 'NFC', kind: 'yesno' },
      { name: 'usb', label: 'USB', kind: 'text', max: SHORT, placeholder: 'e.g. USB-C 3.2' },
      { name: 'sim', label: 'SIM', kind: 'text', max: SHORT, placeholder: 'e.g. Dual nano-SIM + eSIM' },
    ],
  },
  audio: {
    legend: 'Audio',
    fields: [
      { name: 'speakers', label: 'Speakers', kind: 'text', max: SHORT, placeholder: 'e.g. Stereo' },
      { name: 'headphoneJack', label: '3.5 mm headphone jack', kind: 'yesno' },
    ],
  },
};

export type ListPath = 'specs.cameras' | 'specs.extras' | 'variants' | 'colors' | 'stores' | 'pros' | 'cons';

const LIST_PATHS: readonly ListPath[] = [
  'specs.cameras',
  'specs.extras',
  'variants',
  'colors',
  'stores',
  'pros',
  'cons',
];

/** Maximum rows per list (the schema's limits). */
export const LIST_LIMITS: Record<ListPath, number> = {
  'specs.cameras': PHONE_LIMITS.cameras,
  'specs.extras': PHONE_LIMITS.extras,
  variants: PHONE_LIMITS.variants,
  colors: PHONE_LIMITS.colors,
  stores: PHONE_LIMITS.stores,
  pros: PHONE_LIMITS.listItems,
  cons: PHONE_LIMITS.listItems,
};

const ROW_LABELS: Record<ListPath, { item: string; list: string; fields: Record<string, string> }> = {
  'specs.cameras': {
    item: 'Camera',
    list: 'Cameras',
    fields: { role: 'type', megapixels: 'megapixels', aperture: 'aperture', zoom: 'zoom', features: 'features' },
  },
  'specs.extras': {
    item: 'Extra row',
    list: 'Extra rows',
    fields: { group: 'section', label: 'name', value: 'value' },
  },
  variants: {
    item: 'Variant',
    list: 'Variants',
    fields: { ramGb: 'RAM', storageGb: 'storage', price: 'launch price' },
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
  'specs.sensors': 'Sensors',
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

const SECTION_BY_ROOT: Record<string, SectionId> = {
  brand: 'basics',
  model: 'basics',
  slug: 'basics',
  tagline: 'basics',
  launchDate: 'basics',
  published: 'basics',
  noindex: 'basics',
  imageUrl: 'look',
  imageAlt: 'look',
  palette: 'look',
  headline: 'look',
  specs: 'specs',
  variants: 'prices',
  colors: 'prices',
  stores: 'prices',
  priceUpdatedAt: 'prices',
  score: 'review',
  subScores: 'review',
  verdict: 'review',
  pros: 'review',
  cons: 'review',
  reviewHtml: 'review',
  reviewer: 'review',
  metaTitle: 'seo',
  metaDescription: 'seo',
  ogImageUrl: 'seo',
};

/** Which form section shows the field at `path` (the top of the form for errors without a field). */
export function sectionOf(path: string): SectionId {
  return SECTION_BY_ROOT[path.split('.')[0] ?? ''] ?? 'basics';
}

/** The DOM id of the input for a field path; also the target of error-summary links. */
export function fieldId(path: string): string {
  return `pf-${path.replace(/[^a-zA-Z0-9_-]+/g, '-')}`;
}

const isSpecGroupKey = (value: string): value is SpecGroupKey => (SPEC_GROUP_KEYS as readonly string[]).includes(value);

function listOf(path: string): ListPath | undefined {
  return LIST_PATHS.find((list) => path === list || path.startsWith(`${list}.`));
}

function rowsOf(draft: PhoneDraft, list: ListPath): readonly { key: string }[] {
  switch (list) {
    case 'specs.cameras':
      return draft.specs.cameras;
    case 'specs.extras':
      return draft.specs.extras;
    default:
      return draft[list];
  }
}

/** Human name of a field for the error summary: "Display: Screen size (inches)", "Variant 2: launch price". */
export function fieldLabel(path: string, draft: PhoneDraft): string {
  const top = TOP_LABELS[path];
  if (top) return top;
  const [first, second = '', third = ''] = path.split('.');
  if (first === 'specs' && isSpecGroupKey(second)) {
    const group = SPEC_FIELDS[second];
    const field = group.fields.find((def) => def.name === third);
    return field ? `${group.legend}: ${field.label}` : group.legend;
  }
  if (first === 'subScores' && (SUB_SCORE_KEYS as readonly string[]).includes(second)) {
    return `${SUB_SCORE_LABELS[second as SubScoreKey]} sub-score`;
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

export interface ErrorSummaryItem {
  path: string;
  label: string;
  message: string;
  section: SectionId;
}

/** Field errors in the order the fields appear on the form. */
export function errorSummary(errors: FieldErrors, draft: PhoneDraft): ErrorSummaryItem[] {
  return Object.entries(errors)
    .map(([path, message]) => ({ path, message, label: fieldLabel(path, draft), section: sectionOf(path) }))
    .sort((a, b) => SECTION_ORDER.indexOf(a.section) - SECTION_ORDER.indexOf(b.section));
}

/* --------------------------------------------------------- empty values */

let clientKeys = 0;

/** A new row key for rows added in the browser (record rows use r0, r1…, so keys never collide). */
export function nextRowKey(): string {
  clientKeys += 1;
  return `k${clientKeys}`;
}

export const blankCamera = (key: string, role: CameraRole | '' = ''): CameraRow => ({
  key,
  role,
  megapixels: '',
  aperture: '',
  zoom: '',
  features: '',
});
export const blankExtra = (key: string): ExtraRow => ({ key, group: 'other', label: '', value: '' });
export const blankVariant = (key: string): VariantRow => ({ key, ramGb: '', storageGb: '', price: '' });
export const blankColor = (key: string): ColorRow => ({ key, name: '', hex: DEFAULT_BODY_HEX });
export const blankStore = (key: string): StoreRow => ({ key, store: '', url: '', price: '' });
export const blankLine = (key: string): LineRow => ({ key, text: '' });

function emptySpecs(): SpecsDraft {
  return {
    display: { sizeInches: '', type: '', resolution: '', refreshRate: '', peakBrightness: '', protection: '' },
    performance: { chipset: '', cpu: '', gpu: '', process: '' },
    video: { rear: '', front: '' },
    battery: { capacityMah: '', wiredW: '', wirelessW: '', reverseW: '' },
    build: { heightMm: '', widthMm: '', thicknessMm: '', weightG: '', materials: '', ipRating: '' },
    software: { os: '', updates: '' },
    connectivity: { network: '', wifi: '', bluetooth: '', nfc: '', usb: '', sim: '' },
    audio: { speakers: '', headphoneJack: '' },
    sensors: '',
    cameras: [],
    extras: [],
  };
}

const emptySubScores = (): Record<SubScoreKey, string> =>
  Object.fromEntries(SUB_SCORE_KEYS.map((key) => [key, ''])) as Record<SubScoreKey, string>;

export function emptyDraft(): PhoneDraft {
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
export function draftFromRecord(record: AdminPhoneRecord): PhoneDraft {
  const { specs } = record;
  const draft = emptyDraft();
  for (const group of SPEC_GROUP_KEYS) {
    const stored = (specs[group] ?? {}) as Record<string, unknown>;
    const target = draft.specs[group] as Record<string, string>;
    for (const field of SPEC_FIELDS[group].fields) {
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
      sensors: str(specs.sensors),
      cameras: (specs.cameras ?? []).map((camera, index) => ({
        key: `r${index}`,
        role: camera.role,
        megapixels: str(camera.megapixels),
        aperture: str(camera.aperture),
        zoom: str(camera.zoom),
        features: str(camera.features),
      })),
      extras: (specs.extras ?? []).map((extra, index) => ({ key: `r${index}`, ...extra })),
    },
    variants: record.variants.map((variant, index) => ({
      key: `r${index}`,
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
    subScores: Object.fromEntries(SUB_SCORE_KEYS.map((key) => [key, str(record.subScores[key])])) as Record<
      SubScoreKey,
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

/**
 * The slug brand + model would get: '' until either is typed, and '' for a
 * name with no Latin letters or digits (slugify() would answer "post"), so
 * the admin is asked to type one.
 */
export function autoSlug(draft: Pick<PhoneDraft, 'brand' | 'model'>): string {
  const name = phoneName(draft.brand, draft.model);
  if (!name) return '';
  const slug = phoneSlug(draft.brand, draft.model);
  return slug === 'post' && !/post/i.test(name) ? '' : slug;
}

/** The slug that will be saved: the typed one once edited, otherwise the automatic one. */
export function effectiveSlug(draft: PhoneDraft): string {
  return draft.slugEdited ? draft.slug.trim() : autoSlug(draft);
}

/* ------------------------------------------------------- draft → input */

/** True for an empty or whitespace-only input. */
export const blank = (value: string): boolean => value.trim() === '';
const NUMERIC = /^[-+]?(?:\d+\.?\d*|\.\d+)$/;

/**
 * A number when the text is one (commas allowed), otherwise the trimmed text,
 * so the schema answers with its own message ("Enter the megapixels.").
 */
export function numberOrText(value: string): number | string {
  const text = value.trim().replace(/,/g, '');
  return NUMERIC.test(text) ? Number(text) : value.trim();
}

/** Rupee amounts as typed: "₹1,24,999", "Rs. 124999" and "124999" all work. */
export function money(value: string): string | undefined {
  const text = value.trim().replace(/^(?:₹|rs\.?|inr)\s*/i, '');
  return text === '' ? undefined : text;
}

/** True when a Tiptap document has no text and no image (`<p></p>`). */
export function isBlankHtml(html: string): boolean {
  if (/<img\b/i.test(html)) return false;
  return (
    html
      .replace(/<[^>]*>/g, '')
      .replace(/&nbsp;|&#160;/g, ' ')
      .trim() === ''
  );
}

/** True when a row has nothing typed in it, so saving skips it instead of reporting errors. */
export function isBlankRow(list: ListPath, row: object): boolean {
  const r = row as Record<string, string>;
  switch (list) {
    case 'specs.cameras':
      return [r.megapixels, r.aperture, r.zoom, r.features].every((v) => blank(v ?? ''));
    case 'specs.extras':
      return blank(r.label ?? '') && blank(r.value ?? '');
    case 'variants':
      return [r.ramGb, r.storageGb, r.price].every((v) => blank(v ?? ''));
    case 'colors':
      return blank(r.name ?? '') && (r.hex ?? '').toLowerCase() === DEFAULT_BODY_HEX;
    case 'stores':
      return [r.store, r.url, r.price].every((v) => blank(v ?? ''));
    default:
      return blank(r.text ?? '');
  }
}

/** Payload index → row key, per list, for {@link remapErrorPaths}. */
export type RowMap = Partial<Record<ListPath, string[]>>;

function keep<T extends { key: string }>(list: ListPath, rows: readonly T[], rowMap: RowMap): T[] {
  const kept = rows.filter((row) => !isBlankRow(list, row));
  rowMap[list] = kept.map((row) => row.key);
  return kept;
}

/** Drops undefined values, so a payload carries only what was typed. */
export function withoutBlanks(values: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(Object.entries(values).filter(([, value]) => value !== undefined));
}

/** The trimmed text, or undefined when blank. */
export const text = (value: string): string | undefined => (blank(value) ? undefined : value.trim());

/**
 * The save payload for `savePhoneAction`. Blank fields and blank rows are
 * left out; numbers stay text where the schema parses them itself, and become
 * numbers where it does not (megapixels, RAM, storage, score).
 */
export function draftToInput(draft: PhoneDraft): { input: Record<string, unknown>; rowMap: RowMap } {
  const rowMap: RowMap = {};

  const specs: Record<string, unknown> = {};
  for (const group of SPEC_GROUP_KEYS) {
    const values = draft.specs[group] as Record<string, string>;
    const section: Record<string, unknown> = {};
    for (const field of SPEC_FIELDS[group].fields) {
      const value = values[field.name] ?? '';
      if (field.kind === 'yesno') {
        if (value === 'yes' || value === 'no') section[field.name] = value === 'yes';
      } else if (!blank(value)) {
        section[field.name] = value.trim();
      }
    }
    if (Object.keys(section).length > 0) specs[group] = section;
  }
  if (!blank(draft.specs.sensors)) specs.sensors = draft.specs.sensors.trim();
  const cameras = keep('specs.cameras', draft.specs.cameras, rowMap);
  if (cameras.length > 0) {
    specs.cameras = cameras.map((row) =>
      withoutBlanks({
        role: row.role,
        megapixels: numberOrText(row.megapixels),
        aperture: text(row.aperture),
        zoom: text(row.zoom),
        features: text(row.features),
      }),
    );
  }
  const extras = keep('specs.extras', draft.specs.extras, rowMap);
  if (extras.length > 0) {
    specs.extras = extras.map((row) => ({ group: row.group, label: row.label.trim(), value: row.value.trim() }));
  }

  const subScores = withoutBlanks(Object.fromEntries(SUB_SCORE_KEYS.map((key) => [key, text(draft.subScores[key])])));

  const input = withoutBlanks({
    brand: draft.brand.trim(),
    model: draft.model.trim(),
    slug: text(effectiveSlug(draft)),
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
export function remapErrorPaths(errors: FieldErrors, rowMap: RowMap): FieldErrors {
  const out: FieldErrors = {};
  for (const [path, message] of Object.entries(errors)) {
    out[remapPath(path, rowMap)] ??= message;
  }
  return out;
}

function remapPath(path: string, rowMap: RowMap): string {
  const list = listOf(path);
  if (!list || path === list) return path;
  const [index = '', ...rest] = path.slice(list.length + 1).split('.');
  const key = /^\d+$/.test(index) ? rowMap[list]?.[Number(index)] : undefined;
  return key === undefined ? path : [list, key, ...rest].join('.');
}

/* ------------------------------------------------------ live previews */

/** A positive number from loosely typed text, else undefined. */
export function looseNumber(value: string): number | undefined {
  const text = value
    .trim()
    .replace(/,/g, '')
    .replace(/^(?:₹|rs\.?|inr)\s*/i, '');
  if (!NUMERIC.test(text)) return undefined;
  const number = Number(text);
  return Number.isFinite(number) && number > 0 ? number : undefined;
}

/**
 * The specs as the page would read them, from whatever is typed so far
 * (unparseable numbers are skipped). For the live previews only: the server
 * validates the real save.
 */
export function previewSpecs(draft: PhoneDraft): PhoneSpecs {
  const specs: Record<string, unknown> = {};
  for (const group of SPEC_GROUP_KEYS) {
    const values = draft.specs[group] as Record<string, string>;
    const section: Record<string, unknown> = {};
    for (const field of SPEC_FIELDS[group].fields) {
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
  const cameras = draft.specs.cameras.flatMap((row): CameraSpec[] => {
    const megapixels = looseNumber(row.megapixels);
    if (!row.role || megapixels === undefined) return [];
    return [
      {
        role: row.role,
        megapixels,
        ...(text(row.aperture) ? { aperture: row.aperture.trim() } : {}),
        ...(text(row.zoom) ? { zoom: row.zoom.trim() } : {}),
        ...(text(row.features) ? { features: row.features.trim() } : {}),
      },
    ];
  });
  if (cameras.length > 0) specs.cameras = cameras;
  if (!blank(draft.specs.sensors)) specs.sensors = draft.specs.sensors.trim();
  return specs as PhoneSpecs;
}

/** The "from ₹…" price the page would show, from what is typed so far. */
export function previewPriceFrom(draft: PhoneDraft): number | null {
  const variants = draft.variants.flatMap((row): Variant[] => {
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
export function previewScore(draft: PhoneDraft): number | null {
  const score = looseNumber(draft.score);
  return score !== undefined && score >= 1 && score <= 10 ? Math.round(score * 10) / 10 : null;
}

/** Rear lenses for the drawn phone (0–5), as the public page counts them. */
export function previewLensCount(draft: PhoneDraft): number {
  return Math.min(5, rearCameras(previewSpecs(draft)).length);
}

/* ------------------------------------------------------- section counts */

const filled = (values: readonly string[]): number => values.filter((value) => !blank(value)).length;

/** How many fields of a section hold a value, shown on the collapsed section. */
export function countFilled(draft: PhoneDraft, section: SectionId): number {
  switch (section) {
    case 'basics':
      return filled([draft.brand, draft.model, draft.tagline, draft.launchDate]);
    case 'look':
      return filled([draft.imageUrl, draft.imageAlt, draft.headline]);
    case 'specs': {
      let count = filled([draft.specs.sensors]);
      for (const group of SPEC_GROUP_KEYS) count += filled(Object.values(draft.specs[group]) as string[]);
      count += draft.specs.cameras.filter((row) => !isBlankRow('specs.cameras', row)).length;
      count += draft.specs.extras.filter((row) => !isBlankRow('specs.extras', row)).length;
      return count;
    }
    case 'prices':
      return (
        draft.variants.filter((row) => !isBlankRow('variants', row)).length +
        draft.colors.filter((row) => !isBlankRow('colors', row)).length +
        draft.stores.filter((row) => !isBlankRow('stores', row)).length +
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

/* --------------------------------------------------------- save button */

/**
 * The main save button's label: what pressing it will do, given the
 * Published box and whether the saved phone is public right now.
 */
export function saveButtonLabel(published: boolean, savedPublished: boolean): string {
  if (published) return savedPublished ? 'Update' : 'Publish';
  return savedPublished ? 'Unpublish' : 'Save draft';
}

/* ------------------------------------------------------------- AI fill */

type GroupFill = { [G in SpecGroupKey]?: Partial<SpecsDraft[G]> };

/** Form values found in a spec sheet. Only filled values are present. */
export interface DraftFill {
  brand?: string;
  model?: string;
  launchDate?: string;
  specs: GroupFill & {
    sensors?: string;
    cameras?: Omit<CameraRow, 'key'>[];
    extras?: Omit<ExtraRow, 'key'>[];
  };
  variants?: Omit<VariantRow, 'key'>[];
  colors?: Omit<ColorRow, 'key'>[];
}

/** Validated AI facts → form strings. */
export function factsToDraftFill(facts: ExtractedPhoneFacts): DraftFill {
  const fill: DraftFill = { specs: {} };
  if (facts.brand) fill.brand = facts.brand;
  if (facts.model) fill.model = facts.model;
  if (facts.launchDate) fill.launchDate = facts.launchDate;

  for (const group of SPEC_GROUP_KEYS) {
    const stored = facts.specs[group] as Record<string, unknown> | undefined;
    if (!stored) continue;
    const section: Record<string, string> = {};
    for (const field of SPEC_FIELDS[group].fields) {
      const value = stored[field.name];
      if (typeof value === 'boolean') section[field.name] = value ? 'yes' : 'no';
      else if (typeof value === 'number' || (typeof value === 'string' && value.trim() !== '')) {
        section[field.name] = String(value);
      }
    }
    if (Object.keys(section).length > 0) (fill.specs as Record<string, unknown>)[group] = section;
  }
  if (facts.specs.sensors) fill.specs.sensors = facts.specs.sensors;
  if (facts.specs.cameras?.length) {
    fill.specs.cameras = facts.specs.cameras.map((camera) => ({
      role: camera.role,
      megapixels: String(camera.megapixels),
      aperture: camera.aperture ?? '',
      zoom: camera.zoom ?? '',
      features: camera.features ?? '',
    }));
  }
  if (facts.specs.extras?.length) {
    fill.specs.extras = facts.specs.extras.map(({ group, label, value }) => ({ group, label, value }));
  }
  if (facts.variants.length > 0) {
    fill.variants = facts.variants.map((variant) => ({
      ramGb: String(variant.ramGb),
      storageGb: String(variant.storageGb),
      price: str(variant.price),
    }));
  }
  if (facts.colors.length > 0) fill.colors = facts.colors.map(({ name, hex }) => ({ name, hex }));
  return fill;
}

/** How many form values a fill would set (shown before merging). */
export function countFill(fill: DraftFill): number {
  let count = [fill.brand, fill.model, fill.launchDate, fill.specs.sensors].filter(Boolean).length;
  for (const group of SPEC_GROUP_KEYS) count += Object.keys(fill.specs[group] ?? {}).length;
  count += fill.specs.cameras?.length ?? 0;
  count += fill.specs.extras?.length ?? 0;
  count += fill.variants?.length ?? 0;
  count += fill.colors?.length ?? 0;
  return count;
}

export interface FillChange {
  path: string;
  label: string;
  value: string;
  section: SectionId;
}

export interface FillResult {
  draft: PhoneDraft;
  /** Values written into the form. */
  changes: FillChange[];
  /** Labels of fields that already had a different value and were left alone. */
  kept: string[];
}

export const YES_NO: Record<string, string> = { yes: 'Yes', no: 'No' };

/** Same value for merging purposes: case and spacing are ignored, and numbers compare as numbers (6.8 = 6.80). */
export function sameValue(a: string, b: string): boolean {
  const x = a.trim().toLowerCase();
  const y = b.trim().toLowerCase();
  if (x === y) return true;
  const [m, n] = [looseNumber(x), looseNumber(y)];
  return m !== undefined && m === n;
}

function listSummary(list: ListPath, rows: readonly Record<string, string>[]): string {
  switch (list) {
    case 'specs.cameras':
      return rows
        .map((row) => `${row.megapixels} MP ${CAMERA_ROLE_LABELS[row.role as CameraRole] ?? ''}`.trim())
        .join(', ');
    case 'variants':
      return rows
        .map((row) => {
          const price = looseNumber(row.price ?? '');
          return `${row.ramGb} GB + ${row.storageGb} GB${price ? ` (${formatInr(price)})` : ''}`;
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
 * only ever filled when empty: they name the phone being edited. Lists are
 * replaced as a whole, and only when empty (or with `overwrite`).
 */
export function mergeAiFill(
  draft: PhoneDraft,
  fill: DraftFill,
  { overwrite, makeKey }: { overwrite: boolean; makeKey: () => string },
): FillResult {
  const next: PhoneDraft = {
    ...draft,
    specs: {
      ...draft.specs,
      ...Object.fromEntries(SPEC_GROUP_KEYS.map((group) => [group, { ...draft.specs[group] }])),
    } as SpecsDraft,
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
      kept.push(fieldLabel(path, next));
      return;
    }
    apply(value);
    changes.push({ path, label: fieldLabel(path, next), value: YES_NO[value] ?? value, section: sectionOf(path) });
  };

  scalar('brand', next.brand, fill.brand, (v) => (next.brand = v), false);
  scalar('model', next.model, fill.model, (v) => (next.model = v), false);
  scalar('launchDate', next.launchDate, fill.launchDate, (v) => (next.launchDate = v));

  for (const group of SPEC_GROUP_KEYS) {
    const values = fill.specs[group] as Record<string, string> | undefined;
    if (!values) continue;
    const target = next.specs[group] as Record<string, string>;
    for (const field of SPEC_FIELDS[group].fields) {
      scalar(
        `specs.${group}.${field.name}`,
        target[field.name] ?? '',
        values[field.name],
        (v) => (target[field.name] = v),
      );
    }
  }
  scalar('specs.sensors', next.specs.sensors, fill.specs.sensors, (v) => (next.specs.sensors = v));

  const replaceList = <T extends { key: string }>(
    list: ListPath,
    current: readonly T[],
    rows: readonly Omit<T, 'key'>[] | undefined,
    apply: (rows: T[]) => void,
  ): void => {
    if (!rows || rows.length === 0) return;
    if (current.some((row) => !isBlankRow(list, row)) && !overwrite) {
      kept.push(ROW_LABELS[list].list);
      return;
    }
    const withKeys = rows.slice(0, LIST_LIMITS[list]).map((row) => ({ ...row, key: makeKey() }) as T);
    apply(withKeys);
    changes.push({
      path: list,
      label: ROW_LABELS[list].list,
      value: listSummary(list, withKeys as unknown as Record<string, string>[]),
      section: sectionOf(list),
    });
  };

  replaceList('specs.cameras', next.specs.cameras, fill.specs.cameras, (rows) => (next.specs.cameras = rows));
  replaceList('specs.extras', next.specs.extras, fill.specs.extras, (rows) => (next.specs.extras = rows));
  replaceList('variants', next.variants, fill.variants, (rows) => (next.variants = rows));
  replaceList('colors', next.colors, fill.colors, (rows) => (next.colors = rows));

  return { draft: next, changes, kept };
}

/** One AI fill as Quick fill reports it: what was filled, what was kept, and any wrong-phone warning. */
export interface QuickFillOutcome {
  changes: FillChange[];
  kept: string[];
  warning?: string;
}

/**
 * Quick fill's status line, plus text that only screen readers get from it.
 * The line is the section's one live region, so the wrong-phone warning and
 * the kept-values note, which show below it, are spoken from there too
 * (WCAG 4.1.3).
 */
export function quickFillStatus(
  running: boolean,
  error: string | null,
  outcome: QuickFillOutcome | null,
): { status: string; screenReaderExtra: string } {
  if (running) return { status: 'Reading the spec sheet. This can take up to a minute.', screenReaderExtra: '' };
  if (error) return { status: error, screenReaderExtra: '' };
  if (!outcome) return { status: '', screenReaderExtra: '' };

  const filled = outcome.changes.length;
  let status = `Filled ${filled} ${filled === 1 ? 'value' : 'values'}. Check them below, then save. Nothing is saved yet.`;
  if (filled === 0) {
    status =
      outcome.kept.length > 0
        ? 'Nothing filled: every field the text covers already has a value.'
        : 'Nothing new: the form already has the values in this text.';
  }
  const screenReaderExtra = [
    outcome.warning ? `Warning: ${outcome.warning}` : '',
    outcome.kept.length > 0 ? `Kept what you had already entered for: ${outcome.kept.join(', ')}.` : '',
  ]
    .filter(Boolean)
    .join(' ');
  return { status, screenReaderExtra };
}

/** Options for the camera role select, in schema order. */
export const CAMERA_ROLE_OPTIONS = CAMERA_ROLES.map((role) => ({ value: role, label: CAMERA_ROLE_LABELS[role] }));

/** Options for the extra-row section select, in page order. */
export const SPEC_GROUP_OPTIONS = SPEC_GROUPS.map((group) => ({ value: group, label: SPEC_GROUP_LABELS[group] }));

/* ------------------------------------------------------ draft updates */

/** Props every form section receives. `update` takes a function of the latest draft. */
export interface DraftProps {
  draft: PhoneDraft;
  update: (change: (draft: PhoneDraft) => PhoneDraft) => void;
  errors: FieldErrors;
}

export interface ListRowTypes {
  'specs.cameras': CameraRow;
  'specs.extras': ExtraRow;
  variants: VariantRow;
  colors: ColorRow;
  stores: StoreRow;
  pros: LineRow;
  cons: LineRow;
}

/** Sets one structured spec field, e.g. specs.display.sizeInches. */
export function setSpecField<G extends SpecGroupKey>(
  draft: PhoneDraft,
  group: G,
  name: keyof SpecsDraft[G] & string,
  value: string,
): PhoneDraft {
  return { ...draft, specs: { ...draft.specs, [group]: { ...draft.specs[group], [name]: value } } };
}

/** Replaces one list's rows. */
export function updateList<L extends ListPath>(
  draft: PhoneDraft,
  list: L,
  change: (rows: ListRowTypes[L][]) => ListRowTypes[L][],
): PhoneDraft {
  if (list === 'specs.cameras' || list === 'specs.extras') {
    const field = list === 'specs.cameras' ? 'cameras' : 'extras';
    return {
      ...draft,
      specs: { ...draft.specs, [field]: change(draft.specs[field] as ListRowTypes[L][]) },
    } as PhoneDraft;
  }
  const field = list as Exclude<ListPath, 'specs.cameras' | 'specs.extras'>;
  return { ...draft, [field]: change(draft[field] as ListRowTypes[L][]) } as PhoneDraft;
}

export function patchRow<T extends { key: string }>(rows: readonly T[], key: string, patch: Partial<T>): T[] {
  return rows.map((row) => (row.key === key ? { ...row, ...patch } : row));
}

export function removeRow<T extends { key: string }>(rows: readonly T[], key: string): T[] {
  return rows.filter((row) => row.key !== key);
}

/** "Samsung Galaxy S23" → lower-case words joined by hyphens, as the slug field expects. */
export function tidySlug(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/** Today's date in the admin's time zone, as YYYY-MM-DD for <input type="date">. */
export function todayIso(now: Date = new Date()): string {
  const local = new Date(now.getTime() - now.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 10);
}

/** "https://example.com" → "example.com", for the address previews (a bare host is returned as is). */
export function hostOf(url: string): string {
  try {
    return new URL(url).host;
  } catch {
    return url.replace(/^[a-z]+:\/\//i, '').replace(/\/.*$/, '');
  }
}

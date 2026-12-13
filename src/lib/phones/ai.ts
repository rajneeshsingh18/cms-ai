import 'server-only';
import type { Schema } from '@google/genai';
import {
  SHARED_EXTRACTION_RULES,
  askForFacts,
  brandSchema,
  colorsSchemaPart,
  enumText,
  flag,
  integer,
  isIsoDate,
  isRecord,
  list,
  modelSchema,
  number,
  object,
  readColors,
  readSpecs,
  readVariants,
  text,
  type DeviceNameHint,
} from '../devices/ai';
import { DEFAULT_BODY_HEX } from './format';
import { colorSchema, phoneSpecsSchema, variantSchema } from './schema';
import { CAMERA_ROLES, PHONE_LIMITS, SPEC_GROUPS, type ColorOption, type PhoneSpecs, type Variant } from './types';

/**
 * "Fill with AI" for the phone form (ADR-016): copies the facts in a pasted
 * spec sheet into the form's fields. Server-only, because it holds the Gemini
 * key (through src/lib/devices/ai.ts, shared with every kind: ADR-021).
 *
 * Gemini answers in JSON shaped by {@link PHONE_FACTS_SCHEMA}, and every value
 * is then checked with the same zod rules as a save, field by field, so one
 * odd value drops only itself. The prompt forbids outside knowledge: a field
 * the text does not state stays empty, and the admin reviews everything
 * before saving (nothing is saved automatically).
 */

export { AiResponseError, buildExtractionPrompt, isIsoDate, nameMismatch, parseAiJson } from '../devices/ai';

/** What the editor typed, used to steer the extraction and to spot a mismatched spec sheet. */
export type PhoneNameHint = DeviceNameHint;

/** Validated facts from a spec sheet. Only fields the text stated are present. */
export interface ExtractedPhoneFacts {
  brand?: string;
  model?: string;
  /** YYYY-MM-DD */
  launchDate?: string;
  specs: PhoneSpecs;
  variants: Variant[];
  colors: ColorOption[];
}

/* ------------------------------------------------------------ the schema */

/**
 * The answer's shape. Every value is nullable and nothing is required, so the
 * model is never pushed to invent a value to complete an object.
 */
export const PHONE_FACTS_SCHEMA: Schema = object({
  brand: text('The maker, e.g. "Samsung".'),
  model: text('The model name without the maker, e.g. "Galaxy S23 Ultra".'),
  launchDate: text('Launch or release date as YYYY-MM-DD, only when the day, month and year are all stated.'),
  display: object({
    sizeInches: number('Screen diagonal in inches.'),
    type: text('Panel type, e.g. "Dynamic AMOLED 2X".'),
    resolution: text('Resolution in pixels as stated, e.g. "1440 × 3088".'),
    refreshRate: number('Maximum refresh rate in Hz.'),
    peakBrightness: number('Peak brightness in nits.'),
    protection: text('Cover glass, e.g. "Gorilla Glass Victus 2".'),
  }),
  performance: object({
    chipset: text('Chipset, e.g. "Snapdragon 8 Gen 2".'),
    cpu: text('CPU cores and clock speeds as stated.'),
    gpu: text('GPU, e.g. "Adreno 740".'),
    process: text('Manufacturing process, e.g. "4 nm".'),
  }),
  cameras: list(
    object({
      role: enumText(CAMERA_ROLES, 'What the camera is.'),
      megapixels: number('Resolution in megapixels.'),
      aperture: text('Aperture, e.g. "f/1.7".'),
      zoom: text('Optical zoom relative to the main camera, e.g. "3x" or "0.6x".'),
      features: text('Other stated details: OIS, autofocus type, sensor size.'),
    }),
    PHONE_LIMITS.cameras,
    'One entry per camera: rear cameras first with the main camera first, then front cameras with role "front".',
  ),
  video: object({
    rear: text('Rear video modes, e.g. "8K@30fps, 4K@60fps".'),
    front: text('Front video modes.'),
  }),
  battery: object({
    capacityMah: integer('Battery capacity in mAh.'),
    wiredW: number('Wired charging power in watts.'),
    wirelessW: number('Wireless charging power in watts.'),
    reverseW: number('Reverse wireless charging power in watts.'),
  }),
  build: object({
    heightMm: number('Height in mm.'),
    widthMm: number('Width in mm.'),
    thicknessMm: number('Thickness in mm.'),
    weightG: number('Weight in grams.'),
    materials: text('Frame and back materials as stated.'),
    ipRating: text('Dust and water rating, e.g. "IP68".'),
  }),
  software: object({
    os: text('Operating system and skin, e.g. "Android 14, One UI 6".'),
    updates: text('Promised OS and security updates as stated.'),
  }),
  connectivity: object({
    network: text('Mobile network, e.g. "5G".'),
    wifi: text('Wi-Fi standard, e.g. "Wi-Fi 7".'),
    bluetooth: text('Bluetooth version, e.g. "5.3".'),
    nfc: flag('Whether the phone has NFC, only if stated.'),
    usb: text('USB port, e.g. "USB-C 3.2".'),
    sim: text('SIM support, e.g. "Dual nano-SIM + eSIM".'),
  }),
  audio: object({
    speakers: text('Speakers, e.g. "Stereo".'),
    headphoneJack: flag('Whether there is a 3.5 mm headphone jack, only if stated.'),
  }),
  sensors: text('Sensors as stated, e.g. "Ultrasonic fingerprint, accelerometer, gyro".'),
  extras: list(
    object({
      group: enumText(SPEC_GROUPS, 'Section of the spec table.'),
      label: text('Short row name, e.g. "Stylus".'),
      value: text('The stated value.'),
    }),
    PHONE_LIMITS.extras,
    'Other stated specs with no field of their own (stylus, SAR value, frequency bands…).',
  ),
  variants: list(
    object({
      ramGb: integer('RAM in GB.'),
      storageGb: integer('Storage in GB (1 TB = 1024).'),
      price: integer('Price in whole Indian rupees for this exact variant, only if a rupee price is stated.'),
    }),
    PHONE_LIMITS.variants,
    'RAM + storage configurations sold.',
  ),
  colors: colorsSchemaPart(),
});

/* ------------------------------------------------------------ the prompt */

export const EXTRACTION_INSTRUCTIONS = [
  'You copy smartphone specifications from a pasted spec sheet into JSON for an Indian phone review site.',
  ...SHARED_EXTRACTION_RULES.slice(0, 5),
  'Copy text values short and as written, e.g. "IP68" or "Snapdragon 8 Gen 2".',
  SHARED_EXTRACTION_RULES[6] as string,
].join('\n');

/* -------------------------------------------------------- reading answers */

const LIST_CAPS: Partial<Record<keyof PhoneSpecs, number>> = {
  cameras: PHONE_LIMITS.cameras,
  extras: PHONE_LIMITS.extras,
};

/**
 * Turns Gemini's JSON into facts the form can trust: every section is
 * validated with the save schema, invalid values are dropped, lists are capped
 * and de-duplicated. Never throws.
 */
export function readExtractedFacts(raw: unknown): ExtractedPhoneFacts {
  const source = isRecord(raw) ? raw : {};
  const facts: ExtractedPhoneFacts = { specs: {}, variants: [], colors: [] };

  const brand = brandSchema.safeParse(source.brand);
  if (brand.success) facts.brand = brand.data;
  const model = modelSchema.safeParse(source.model);
  if (model.success) facts.model = model.data;
  if (isIsoDate(source.launchDate)) facts.launchDate = source.launchDate;

  facts.specs = readSpecs<PhoneSpecs>(phoneSpecsSchema, source, LIST_CAPS);
  facts.variants = readVariants(variantSchema, source.variants);
  facts.colors = readColors(colorSchema, source.colors, DEFAULT_BODY_HEX);
  return facts;
}

/**
 * Asks Gemini for the facts in `sourceText`. Throws AiNotConfiguredError
 * without a key and AiResponseError when the answer cannot be read; network
 * and quota errors from the SDK pass through.
 */
export async function extractPhoneFacts(sourceText: string, hint: PhoneNameHint): Promise<ExtractedPhoneFacts> {
  return readExtractedFacts(await askForFacts(sourceText, hint, EXTRACTION_INSTRUCTIONS, PHONE_FACTS_SCHEMA));
}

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
import { colorSchema, laptopSpecsSchema, laptopVariantSchema } from './schema';
import { LAPTOP_LIMITS, LAPTOP_SPEC_GROUPS, type ColorOption, type LaptopSpecs, type LaptopVariant } from './types';

/**
 * "Fill with AI" for the laptop form (ADR-021): copies the facts in a pasted
 * spec sheet into the form's fields. The client, the prompt framing and the
 * answer reading are shared with phones (src/lib/devices/ai.ts); this module
 * holds the laptop answer schema and instructions. Nothing is saved
 * automatically: the admin checks every value.
 */

export { AiResponseError, buildExtractionPrompt, isIsoDate, nameMismatch, parseAiJson } from '../devices/ai';

export type LaptopNameHint = DeviceNameHint;

/** Validated facts from a spec sheet. Only fields the text stated are present. */
export interface ExtractedLaptopFacts {
  brand?: string;
  model?: string;
  /** YYYY-MM-DD */
  launchDate?: string;
  specs: LaptopSpecs;
  variants: LaptopVariant[];
  colors: ColorOption[];
}

/* ------------------------------------------------------------ the schema */

/**
 * The answer's shape. Every value is nullable and nothing is required, so the
 * model is never pushed to invent a value to complete an object.
 */
export const LAPTOP_FACTS_SCHEMA: Schema = object({
  brand: text('The maker, e.g. "Dell".'),
  model: text('The model name without the maker, e.g. "XPS 13 9345".'),
  launchDate: text('Launch or release date as YYYY-MM-DD, only when the day, month and year are all stated.'),
  processor: object({
    name: text('Processor, e.g. "Intel Core Ultra 7 155H".'),
    cores: text('Core and thread count as stated, e.g. "16 cores (6P + 8E + 2 LPE), 22 threads".'),
    boostGhz: number('Maximum boost clock in GHz.'),
    process: text('Manufacturing process, e.g. "4 nm".'),
    npuTops: number('Neural engine performance in TOPS.'),
  }),
  graphics: object({
    name: text('Graphics, e.g. "NVIDIA GeForce RTX 4060 Laptop GPU" or "Intel Arc Graphics".'),
    memoryGb: number('Dedicated video memory in GB; null for integrated graphics.'),
    tgpW: number('Graphics power limit in watts (TGP).'),
  }),
  memory: object({
    ramType: text('RAM type and speed, e.g. "LPDDR5X-7467".'),
    maxRamGb: number('Largest RAM offered or supported, in GB.'),
    ramUpgradeable: flag('Whether the RAM can be upgraded later, only if stated (soldered means no).'),
    storageType: text('Storage type, e.g. "PCIe 4.0 NVMe SSD".'),
    storageSlots: text('Storage slots, e.g. "1 × M.2 2280".'),
  }),
  display: object({
    sizeInches: number('Screen diagonal in inches.'),
    type: text('Panel type, e.g. "OLED" or "IPS".'),
    resolution: text('Resolution in pixels as stated, e.g. "2880 × 1800".'),
    refreshRate: number('Maximum refresh rate in Hz.'),
    peakBrightness: number('Peak brightness in nits.'),
    aspectRatio: text('Aspect ratio, e.g. "16:10".'),
    colorGamut: text('Colour gamut coverage, e.g. "100% DCI-P3".'),
    touch: flag('Whether the screen is a touchscreen, only if stated.'),
  }),
  battery: object({
    capacityWh: number('Battery capacity in watt-hours (Wh).'),
    chargerW: number('Bundled charger power in watts.'),
    claimedHours: number("The maker's claimed battery life in hours."),
    fastCharge: text('Fast-charging claim as stated, e.g. "50% in 30 minutes".'),
    usbCCharging: flag('Whether it charges over USB-C, only if stated.'),
  }),
  ports: object({
    usbC: text('USB-C ports with their standard, e.g. "2 × Thunderbolt 4".'),
    usbA: text('USB-A ports, e.g. "1 × USB-A 3.2 Gen 1".'),
    hdmi: text('HDMI port and version, e.g. "HDMI 2.1".'),
    cardReader: text('Card reader, e.g. "microSD".'),
    ethernet: text('Wired network port, e.g. "Gigabit Ethernet".'),
    headphoneJack: flag('Whether there is a 3.5 mm headphone jack, only if stated.'),
    wifi: text('Wi-Fi standard, e.g. "Wi-Fi 7".'),
    bluetooth: text('Bluetooth version, e.g. "5.4".'),
    other: text('Any other port or slot stated.'),
  }),
  input: object({
    keyboard: text('Keyboard as stated: backlight, key travel, layout.'),
    numpad: flag('Whether the keyboard has a number pad, only if stated.'),
    trackpad: text('Trackpad as stated: material, size, haptics.'),
    fingerprint: flag('Whether there is a fingerprint reader, only if stated.'),
    faceUnlock: flag('Whether there is an IR or face-unlock camera, only if stated.'),
  }),
  build: object({
    widthMm: number('Width in mm.'),
    depthMm: number('Depth in mm.'),
    thicknessMm: number('Thickness (height) in mm; the largest figure if a range is given.'),
    weightKg: number('Weight in kilograms (1 kg = 1000 g).'),
    materials: text('Chassis materials as stated.'),
    formFactor: text('Form factor, e.g. "Clamshell" or "2-in-1 convertible".'),
    durability: text('Durability rating, e.g. "MIL-STD-810H".'),
  }),
  software: object({
    os: text('Operating system as shipped, e.g. "Windows 11 Home".'),
    preinstalled: text('Preinstalled software as stated.'),
    warranty: text('Warranty as stated, e.g. "1 year onsite".'),
  }),
  audio: object({
    speakers: text('Speakers, e.g. "Quad speakers, Dolby Atmos".'),
    microphones: text('Microphones, e.g. "Dual-array".'),
    webcam: text('Webcam, e.g. "1080p with IR".'),
    privacyShutter: flag('Whether the webcam has a privacy shutter, only if stated.'),
  }),
  extras: list(
    object({
      group: enumText(LAPTOP_SPEC_GROUPS, 'Section of the spec table.'),
      label: text('Short row name, e.g. "Stylus".'),
      value: text('The stated value.'),
    }),
    LAPTOP_LIMITS.extras,
    'Other stated specs with no field of their own (stylus, security chip, certifications…).',
  ),
  variants: list(
    object({
      processor: text('The processor of this configuration, only when the text sells several.'),
      graphics: text('The graphics of this configuration, only when the text sells several.'),
      ramGb: integer('RAM in GB.'),
      storageGb: integer('Storage in GB (1 TB = 1024).'),
      price: integer('Price in whole Indian rupees for this exact configuration, only if a rupee price is stated.'),
    }),
    LAPTOP_LIMITS.variants,
    'Configurations sold: chip and graphics where they differ, RAM and storage.',
  ),
  colors: colorsSchemaPart(),
});

/* ------------------------------------------------------------ the prompt */

export const LAPTOP_EXTRACTION_INSTRUCTIONS = [
  'You copy laptop specifications from a pasted spec sheet into JSON for an Indian laptop review site.',
  ...SHARED_EXTRACTION_RULES.slice(0, 5),
  'Battery capacity is in watt-hours (Wh), weight in kilograms, screen size in inches.',
  'Copy text values short and as written, e.g. "OLED" or "Core Ultra 7 155H".',
  SHARED_EXTRACTION_RULES[6] as string,
].join('\n');

/* -------------------------------------------------------- reading answers */

const LIST_CAPS: Partial<Record<keyof LaptopSpecs, number>> = { extras: LAPTOP_LIMITS.extras };

/** A configuration's identity for de-duplication: chip, graphics, RAM and storage. */
const variantIdentity = (variant: LaptopVariant): string =>
  `${variant.processor ?? ''}/${variant.graphics ?? ''}/${variant.ramGb}/${variant.storageGb}`.toLowerCase();

/**
 * Turns Gemini's JSON into facts the form can trust: every section is
 * validated with the save schema, invalid values are dropped, lists are capped
 * and de-duplicated. Never throws.
 */
export function readExtractedLaptopFacts(raw: unknown): ExtractedLaptopFacts {
  const source = isRecord(raw) ? raw : {};
  const facts: ExtractedLaptopFacts = { specs: {}, variants: [], colors: [] };

  const brand = brandSchema.safeParse(source.brand);
  if (brand.success) facts.brand = brand.data;
  const model = modelSchema.safeParse(source.model);
  if (model.success) facts.model = model.data;
  if (isIsoDate(source.launchDate)) facts.launchDate = source.launchDate;

  facts.specs = readSpecs<LaptopSpecs>(laptopSpecsSchema, source, LIST_CAPS);
  facts.variants = readVariants(laptopVariantSchema, source.variants, variantIdentity);
  facts.colors = readColors(colorSchema, source.colors, DEFAULT_BODY_HEX);
  return facts;
}

/** Asks Gemini for the facts in `sourceText` (errors as for extractPhoneFacts). */
export async function extractLaptopFacts(sourceText: string, hint: LaptopNameHint): Promise<ExtractedLaptopFacts> {
  return readExtractedLaptopFacts(
    await askForFacts(sourceText, hint, LAPTOP_EXTRACTION_INSTRUCTIONS, LAPTOP_FACTS_SCHEMA),
  );
}

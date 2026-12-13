import { z } from 'zod';
import {
  buildDeviceInputSchema,
  deviceIdSchema,
  deviceSlugSchema,
  extraSpecSchema,
  longText,
  optionalNumber,
  optionalText,
  readList,
  readStoredSections,
  readStoredSubScores as readStoredDeviceSubScores,
  shortText,
  variantSchema,
} from '../devices/schema';
import {
  CAMERA_ROLES,
  PHONE_LIMITS,
  SPEC_GROUPS,
  SUB_SCORE_KEYS,
  type PhoneSpecs,
  type SubScores,
  type Variant,
} from './types';

/**
 * Zod schemas for phone writes (ADR-016): the admin's save payload, reader
 * reviews, and tolerant readers for JSON already stored in the database.
 * Messages say how to fix the field, because they are shown next to it.
 *
 * The kind-independent parts (field primitives, variants, colours, store
 * links and the Amazon rules, the input-schema builder, the reader-review
 * schema) live in src/lib/devices/schema.ts (ADR-021) and are re-exported.
 */

export {
  DEVICE_SLUG_PATTERN as PHONE_SLUG_PATTERN,
  colorSchema,
  optionalNumber,
  optionalText,
  readStoredColors,
  readStoredStores,
  readerReviewInputSchema,
  storeSchema,
  variantSchema,
  type ReaderReviewInput,
} from '../devices/schema';

export const phoneSlugSchema = deviceSlugSchema('samsung-galaxy-s23');

export const cameraSchema = z.object({
  role: z.enum(CAMERA_ROLES, { errorMap: () => ({ message: 'Choose what this camera is.' }) }),
  megapixels: z
    .number({ invalid_type_error: 'Enter the megapixels.' })
    .positive('Enter the megapixels.')
    .max(400, 'Megapixels must be 400 or fewer.'),
  aperture: optionalText(12, 'Aperture'),
  zoom: optionalText(12, 'Zoom'),
  features: longText('Features'),
});

const text = shortText;

export const phoneSpecsSchema = z.object({
  display: z
    .object({
      sizeInches: optionalNumber(1, 20, 'Screen size'),
      type: text('Display type'),
      resolution: text('Resolution'),
      refreshRate: optionalNumber(24, 480, 'Refresh rate'),
      peakBrightness: optionalNumber(100, 20_000, 'Peak brightness'),
      protection: text('Protection'),
    })
    .optional(),
  performance: z
    .object({
      chipset: text('Chipset'),
      cpu: longText('CPU'),
      gpu: text('GPU'),
      process: optionalText(20, 'Process'),
    })
    .optional(),
  cameras: z.array(cameraSchema).max(PHONE_LIMITS.cameras, `Add at most ${PHONE_LIMITS.cameras} cameras.`).optional(),
  video: z.object({ rear: text('Rear video'), front: text('Front video') }).optional(),
  battery: z
    .object({
      capacityMah: optionalNumber(500, 30_000, 'Battery capacity'),
      wiredW: optionalNumber(1, 500, 'Wired charging'),
      wirelessW: optionalNumber(1, 200, 'Wireless charging'),
      reverseW: optionalNumber(1, 100, 'Reverse charging'),
    })
    .optional(),
  build: z
    .object({
      heightMm: optionalNumber(50, 300, 'Height'),
      widthMm: optionalNumber(30, 250, 'Width'),
      thicknessMm: optionalNumber(3, 40, 'Thickness'),
      weightG: optionalNumber(50, 1_000, 'Weight'),
      materials: longText('Materials'),
      ipRating: optionalText(20, 'IP rating'),
    })
    .optional(),
  software: z.object({ os: text('Operating system'), updates: longText('Updates') }).optional(),
  connectivity: z
    .object({
      network: text('Network'),
      wifi: text('Wi-Fi'),
      bluetooth: text('Bluetooth'),
      nfc: z.boolean().optional(),
      usb: text('USB'),
      sim: text('SIM'),
    })
    .optional(),
  audio: z.object({ speakers: text('Speakers'), headphoneJack: z.boolean().optional() }).optional(),
  sensors: longText('Sensors'),
  extras: extraSpecSchema(SPEC_GROUPS),
});

/** Everything the admin form saves. `slug` may be blank: the action derives it from brand + model. */
export const phoneInputSchema = buildDeviceInputSchema({
  specs: phoneSpecsSchema,
  variant: variantSchema,
  subScoreKeys: SUB_SCORE_KEYS,
  examples: { brand: 'Samsung', model: 'Galaxy S23 Ultra', slug: 'samsung-galaxy-s23' },
});

export type PhoneInput = z.output<typeof phoneInputSchema>;

export const phoneIdSchema = deviceIdSchema;

/**
 * Reads specs stored by an older or newer version of the schema: each section
 * is validated on its own and dropped if invalid, so one bad field cannot
 * blank the whole page.
 */
export function readStoredSpecs(value: unknown): PhoneSpecs {
  return readStoredSections<PhoneSpecs>(phoneSpecsSchema, value);
}

export function readStoredVariants(value: unknown): Variant[] {
  return readList(value, variantSchema);
}

export function readStoredSubScores(value: unknown): SubScores {
  return readStoredDeviceSubScores(SUB_SCORE_KEYS, value);
}

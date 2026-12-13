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
  variantShape,
} from '../devices/schema';
import {
  LAPTOP_SPEC_GROUPS,
  LAPTOP_SUB_SCORE_KEYS,
  type LaptopSpecs,
  type LaptopSubScores,
  type LaptopVariant,
} from './types';

/**
 * Zod schemas for laptop writes (ADR-021): the admin's save payload and
 * tolerant readers for JSON already stored in the database. The primitives,
 * the colour and store rules and the input-schema builder are shared with
 * phones (src/lib/devices/schema.ts). Messages say how to fix the field,
 * because they are shown next to it.
 */

export {
  DEVICE_SLUG_PATTERN as LAPTOP_SLUG_PATTERN,
  colorSchema,
  readStoredColors,
  readStoredStores,
  readerReviewInputSchema,
  storeSchema,
} from '../devices/schema';

export const laptopSlugSchema = deviceSlugSchema('dell-xps-13');

const flag = z.boolean().optional();

export const laptopSpecsSchema = z.object({
  processor: z
    .object({
      name: shortText('Processor'),
      cores: longText('Cores'),
      boostGhz: optionalNumber(0.5, 10, 'Boost clock'),
      process: optionalText(20, 'Process'),
      npuTops: optionalNumber(1, 1_000, 'NPU performance'),
    })
    .optional(),
  graphics: z
    .object({
      name: shortText('Graphics'),
      memoryGb: optionalNumber(1, 64, 'Graphics memory'),
      tgpW: optionalNumber(5, 300, 'Graphics power'),
    })
    .optional(),
  memory: z
    .object({
      ramType: shortText('RAM type'),
      maxRamGb: optionalNumber(1, 512, 'Maximum RAM'),
      ramUpgradeable: flag,
      storageType: shortText('Storage type'),
      storageSlots: shortText('Storage slots'),
    })
    .optional(),
  display: z
    .object({
      sizeInches: optionalNumber(7, 24, 'Screen size'),
      type: shortText('Display type'),
      resolution: shortText('Resolution'),
      refreshRate: optionalNumber(24, 600, 'Refresh rate'),
      peakBrightness: optionalNumber(100, 5_000, 'Peak brightness'),
      aspectRatio: optionalText(12, 'Aspect ratio'),
      colorGamut: shortText('Colour gamut'),
      touch: flag,
    })
    .optional(),
  battery: z
    .object({
      capacityWh: optionalNumber(10, 200, 'Battery capacity'),
      chargerW: optionalNumber(10, 500, 'Charger power'),
      claimedHours: optionalNumber(1, 60, 'Claimed battery life'),
      fastCharge: shortText('Fast charging'),
      usbCCharging: flag,
    })
    .optional(),
  ports: z
    .object({
      usbC: shortText('USB-C ports'),
      usbA: shortText('USB-A ports'),
      hdmi: shortText('HDMI'),
      cardReader: shortText('Card reader'),
      ethernet: shortText('Ethernet'),
      headphoneJack: flag,
      wifi: shortText('Wi-Fi'),
      bluetooth: shortText('Bluetooth'),
      other: longText('Other ports'),
    })
    .optional(),
  input: z
    .object({
      keyboard: longText('Keyboard'),
      numpad: flag,
      trackpad: shortText('Trackpad'),
      fingerprint: flag,
      faceUnlock: flag,
    })
    .optional(),
  build: z
    .object({
      widthMm: optionalNumber(150, 600, 'Width'),
      depthMm: optionalNumber(100, 450, 'Depth'),
      thicknessMm: optionalNumber(3, 80, 'Thickness'),
      weightKg: optionalNumber(0.3, 10, 'Weight'),
      materials: longText('Materials'),
      formFactor: shortText('Form factor'),
      durability: shortText('Durability rating'),
    })
    .optional(),
  software: z
    .object({
      os: shortText('Operating system'),
      preinstalled: longText('Preinstalled software'),
      warranty: shortText('Warranty'),
    })
    .optional(),
  audio: z
    .object({
      speakers: shortText('Speakers'),
      microphones: shortText('Microphones'),
      webcam: shortText('Webcam'),
      privacyShutter: flag,
    })
    .optional(),
  extras: extraSpecSchema(LAPTOP_SPEC_GROUPS),
});

/** A configuration: RAM and storage, plus the chip and graphics when the maker sells several. */
export const laptopVariantSchema = z.object({
  ...variantShape,
  processor: shortText('Processor'),
  graphics: shortText('Graphics'),
});

/** Everything the admin form saves. `slug` may be blank: the action derives it from brand + model. */
export const laptopInputSchema = buildDeviceInputSchema({
  specs: laptopSpecsSchema,
  variant: laptopVariantSchema,
  subScoreKeys: LAPTOP_SUB_SCORE_KEYS,
  examples: { brand: 'Dell', model: 'XPS 13', slug: 'dell-xps-13' },
});

export type LaptopInput = z.output<typeof laptopInputSchema>;

export const laptopIdSchema = deviceIdSchema;

/** Reads stored specs section by section, dropping invalid sections (see readStoredSections). */
export function readStoredLaptopSpecs(value: unknown): LaptopSpecs {
  return readStoredSections<LaptopSpecs>(laptopSpecsSchema, value);
}

export function readStoredLaptopVariants(value: unknown): LaptopVariant[] {
  return readList(value, laptopVariantSchema);
}

export function readStoredLaptopSubScores(value: unknown): LaptopSubScores {
  return readStoredDeviceSubScores(LAPTOP_SUB_SCORE_KEYS, value);
}

/**
 * Laptop spec pages: types and constants (ADR-021).
 *
 * Safe to import from server and client code: no zod, no Prisma, no Node APIs.
 * Everything laptops share with phones (variants, colours, store links, reader
 * reviews, limits, the summary and detail shapes) comes from
 * src/lib/devices/types.ts; this module holds only what is laptop-shaped.
 */
import { RESERVED_DEVICE_SLUGS } from '../devices/kinds';
import {
  DEVICE_LIMITS,
  type DeviceDetailBase,
  type DeviceSummaryBase,
  type ExtraSpec as DeviceExtraSpec,
  type Variant,
} from '../devices/types';

export {
  READER_REVIEW_LIMITS,
  READER_REVIEW_STATUSES,
  type BrandWithCount,
  type ColorOption,
  type ReaderReview,
  type ReaderReviewStats,
  type ReaderReviewStatus,
  type StoreLink,
} from '../devices/types';

/** Groups of the full specification table, in display order. */
export const LAPTOP_SPEC_GROUPS = [
  'launch',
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
  'other',
] as const;
export type LaptopSpecGroupId = (typeof LAPTOP_SPEC_GROUPS)[number];

export const LAPTOP_SPEC_GROUP_LABELS: Record<LaptopSpecGroupId, string> = {
  launch: 'Launch',
  processor: 'Processor',
  graphics: 'Graphics',
  memory: 'Memory and storage',
  display: 'Display',
  battery: 'Battery and charging',
  ports: 'Ports and connectivity',
  input: 'Keyboard and input',
  build: 'Build and weight',
  software: 'Software',
  audio: 'Audio and webcam',
  other: 'Other',
};

/** A free-form row for anything the structured fields do not cover (stylus, warranty, MIL-STD…). */
export type LaptopExtraSpec = DeviceExtraSpec<LaptopSpecGroupId>;

/** Every field is optional: the page shows only what the admin filled in. */
export interface LaptopSpecs {
  processor?: {
    /** "Intel Core Ultra 7 155H" */
    name?: string;
    /** "16 cores (6P + 8E + 2 LPE), 22 threads" */
    cores?: string;
    /** Maximum boost clock, GHz. */
    boostGhz?: number;
    /** Manufacturing process, "4 nm". */
    process?: string;
    /** Neural engine, in TOPS. */
    npuTops?: number;
  };
  graphics?: {
    /** "NVIDIA GeForce RTX 4060 Laptop GPU" or "Intel Arc Graphics" */
    name?: string;
    /** Dedicated video memory in GB; integrated graphics have none. */
    memoryGb?: number;
    /** Graphics power limit, W. */
    tgpW?: number;
  };
  memory?: {
    /** "LPDDR5X-7467" */
    ramType?: string;
    /** Largest RAM the maker offers or allows. */
    maxRamGb?: number;
    /** Whether the RAM can be changed later. */
    ramUpgradeable?: boolean;
    /** "PCIe 4.0 NVMe SSD" */
    storageType?: string;
    /** "1 × M.2 2280 slot" */
    storageSlots?: string;
  };
  display?: {
    sizeInches?: number;
    /** "OLED", "IPS" */
    type?: string;
    /** "2880 × 1800" */
    resolution?: string;
    /** Maximum refresh rate in Hz. */
    refreshRate?: number;
    /** Peak brightness in nits. */
    peakBrightness?: number;
    /** "16:10" */
    aspectRatio?: string;
    /** "100% DCI-P3" */
    colorGamut?: string;
    touch?: boolean;
  };
  battery?: {
    capacityWh?: number;
    /** The bundled charger, W. */
    chargerW?: number;
    /** The maker's claimed battery life, hours. */
    claimedHours?: number;
    /** "50% in 30 minutes" */
    fastCharge?: string;
    /** Charges over USB-C. */
    usbCCharging?: boolean;
  };
  ports?: {
    /** "2 × Thunderbolt 4 (USB-C)" */
    usbC?: string;
    /** "1 × USB-A 3.2 Gen 1" */
    usbA?: string;
    /** "HDMI 2.1" */
    hdmi?: string;
    /** "microSD" */
    cardReader?: string;
    /** "Gigabit Ethernet" */
    ethernet?: string;
    headphoneJack?: boolean;
    wifi?: string;
    bluetooth?: string;
    /** Anything else: a SIM tray, a Kensington slot… */
    other?: string;
  };
  input?: {
    /** "Backlit, 1.5 mm travel" */
    keyboard?: string;
    numpad?: boolean;
    /** "Glass, 130 × 80 mm" */
    trackpad?: string;
    fingerprint?: boolean;
    /** Windows Hello or an equivalent camera unlock. */
    faceUnlock?: boolean;
  };
  build?: {
    /** Footprint and thickness, mm. */
    widthMm?: number;
    depthMm?: number;
    thicknessMm?: number;
    weightKg?: number;
    /** "CNC aluminium lid and base" */
    materials?: string;
    /** "Clamshell", "2-in-1 convertible" */
    formFactor?: string;
    /** "MIL-STD-810H" */
    durability?: string;
    /** Colour options are stored separately (colors). */
  };
  software?: {
    /** "Windows 11 Home" */
    os?: string;
    /** "Microsoft 365 trial, McAfee" */
    preinstalled?: string;
    /** "1 year onsite" */
    warranty?: string;
  };
  audio?: {
    /** "Quad speakers, Dolby Atmos" */
    speakers?: string;
    /** "Dual-array microphones" */
    microphones?: string;
    /** "1080p with IR" */
    webcam?: string;
    privacyShutter?: boolean;
  };
  extras?: LaptopExtraSpec[];
}

/**
 * One configuration sold. Laptops are sold by chip as well as by memory, so a
 * variant can name its processor and graphics; many makers sell one chip in
 * several memory sizes, and then those are left empty.
 */
export interface LaptopVariant extends Variant {
  /** "Core Ultra 5 125H" */
  processor?: string;
  /** "RTX 4050" */
  graphics?: string;
}

export const LAPTOP_SUB_SCORE_KEYS = ['design', 'display', 'performance', 'keyboard', 'battery', 'value'] as const;
export type LaptopSubScoreKey = (typeof LAPTOP_SUB_SCORE_KEYS)[number];
export type LaptopSubScores = Partial<Record<LaptopSubScoreKey, number>>;

export const LAPTOP_SUB_SCORE_LABELS: Record<LaptopSubScoreKey, string> = {
  design: 'Design',
  display: 'Display',
  performance: 'Performance',
  keyboard: 'Keyboard and trackpad',
  battery: 'Battery',
  value: 'Value',
};

/** Field limits shared by the zod schemas and the forms' maxLength attributes. */
export const LAPTOP_LIMITS = DEVICE_LIMITS;

/** Slugs that would collide with static routes under /laptops. */
export const RESERVED_LAPTOP_SLUGS = RESERVED_DEVICE_SLUGS;

/** What listing cards need. Dates are ISO strings (the cache serialises values). */
export interface LaptopSummary extends DeviceSummaryBase {
  /** e.g. 'Core Ultra 7 155H · RTX 4060 · 14" 120 Hz · 75 Wh' */
  keyLine: string;
  /** Screen size for the drawing's proportions; null when unknown. */
  sizeInches: number | null;
}

export interface LaptopDetail extends DeviceDetailBase<LaptopSpecs, LaptopVariant, LaptopSubScores>, LaptopSummary {}

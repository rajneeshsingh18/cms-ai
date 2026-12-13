/**
 * Phone spec pages: shared types and constants (ADR-016).
 *
 * Safe to import from server and client code: no zod, no Prisma, no Node APIs.
 * What phones share with other device kinds (variants, colours, store links,
 * reader reviews, limits, the summary and detail shapes) lives in
 * src/lib/devices/types.ts (ADR-021) and is re-exported here, so every import
 * of this module keeps working.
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
  type Variant,
} from '../devices/types';

export const CAMERA_ROLES = ['main', 'ultrawide', 'telephoto', 'periscope', 'macro', 'depth', 'mono', 'front'] as const;
export type CameraRole = (typeof CAMERA_ROLES)[number];

export const CAMERA_ROLE_LABELS: Record<CameraRole, string> = {
  main: 'Wide',
  ultrawide: 'Ultra-wide',
  telephoto: 'Telephoto',
  periscope: 'Periscope telephoto',
  macro: 'Macro',
  depth: 'Depth',
  mono: 'Monochrome',
  front: 'Front',
};

export interface CameraSpec {
  role: CameraRole;
  megapixels: number;
  /** "f/1.7" */
  aperture?: string;
  /** Optical zoom relative to the main camera: "3x", "0.6x". */
  zoom?: string;
  /** "OIS, Laser AF, 1/1.3-inch sensor" */
  features?: string;
}

/** Groups of the full specification table, in display order. */
export const SPEC_GROUPS = [
  'launch',
  'display',
  'performance',
  'memory',
  'cameras',
  'video',
  'battery',
  'design',
  'software',
  'connectivity',
  'audio',
  'sensors',
  'other',
] as const;
export type SpecGroupId = (typeof SPEC_GROUPS)[number];

export const SPEC_GROUP_LABELS: Record<SpecGroupId, string> = {
  launch: 'Launch',
  display: 'Display',
  performance: 'Performance',
  memory: 'Memory and storage',
  cameras: 'Cameras',
  video: 'Video',
  battery: 'Battery and charging',
  design: 'Design and build',
  software: 'Software',
  connectivity: 'Connectivity',
  audio: 'Audio',
  sensors: 'Sensors',
  other: 'Other',
};

/** A free-form row for anything the structured fields do not cover (S Pen, SAR, bands…). */
export type ExtraSpec = DeviceExtraSpec<SpecGroupId>;

/** Every field is optional: the page shows only what the admin filled in. */
export interface PhoneSpecs {
  display?: {
    sizeInches?: number;
    /** "Dynamic AMOLED 2X" */
    type?: string;
    /** "3088 × 1440" */
    resolution?: string;
    /** Maximum refresh rate in Hz. */
    refreshRate?: number;
    /** Peak brightness in nits. */
    peakBrightness?: number;
    protection?: string;
  };
  performance?: {
    chipset?: string;
    cpu?: string;
    gpu?: string;
    /** Manufacturing process, "4 nm". */
    process?: string;
  };
  /** Rear cameras and front cameras (role "front"), main camera first. */
  cameras?: CameraSpec[];
  video?: { rear?: string; front?: string };
  battery?: {
    capacityMah?: number;
    /** Watts. */
    wiredW?: number;
    wirelessW?: number;
    reverseW?: number;
  };
  build?: {
    heightMm?: number;
    widthMm?: number;
    thicknessMm?: number;
    weightG?: number;
    materials?: string;
    /** "IP68" */
    ipRating?: string;
  };
  software?: {
    /** "Android 13, One UI 5.1" */
    os?: string;
    /** "4 OS upgrades, 5 years of security updates" */
    updates?: string;
  };
  connectivity?: {
    network?: string;
    wifi?: string;
    bluetooth?: string;
    nfc?: boolean;
    usb?: string;
    sim?: string;
  };
  audio?: { speakers?: string; headphoneJack?: boolean };
  /** "In-display ultrasonic fingerprint, accelerometer, gyro, barometer" */
  sensors?: string;
  extras?: ExtraSpec[];
}

export const SUB_SCORE_KEYS = ['design', 'display', 'performance', 'camera', 'battery', 'value'] as const;
export type SubScoreKey = (typeof SUB_SCORE_KEYS)[number];
export type SubScores = Partial<Record<SubScoreKey, number>>;

export const SUB_SCORE_LABELS: Record<SubScoreKey, string> = {
  design: 'Design',
  display: 'Display',
  performance: 'Performance',
  camera: 'Camera',
  battery: 'Battery',
  value: 'Value',
};

/** Field limits shared by the zod schemas and the forms' maxLength attributes. */
export const PHONE_LIMITS = {
  ...DEVICE_LIMITS,
  cameras: 8,
} as const;

/** Slugs that would collide with static routes under /phones. */
export const RESERVED_PHONE_SLUGS = RESERVED_DEVICE_SLUGS;

/** What listing cards need. Dates are ISO strings (the cache serialises values). */
export interface PhoneSummary extends DeviceSummaryBase {
  /** e.g. '6.8" display · Snapdragon 8 Gen 2 · 5,000 mAh' */
  keyLine: string;
  rearLensCount: number;
}

export interface PhoneDetail extends DeviceDetailBase<PhoneSpecs, Variant, SubScores>, PhoneSummary {}

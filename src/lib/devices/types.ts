/**
 * Types and limits shared by every device kind (ADR-021): what a phone and a
 * laptop have in common on the page and in the admin. Kind-specific spec
 * shapes live in src/lib/phones/types.ts and src/lib/laptops/types.ts.
 *
 * Safe to import from server and client code: no zod, no Prisma, no Node
 * APIs. Limits live here so client forms can set `maxLength` without
 * bundling zod (the same split as src/lib/contact.ts).
 */

/** One memory configuration. Storage of 1024 GB or more is shown in TB. */
export interface Variant {
  ramGb: number;
  storageGb: number;
  /** Launch price in whole rupees. */
  price?: number;
}

export interface ColorOption {
  name: string;
  /** "#1f2937" */
  hex: string;
}

/** A retailer link. Rendered rel="sponsored nofollow noopener" (affiliate). */
export interface StoreLink {
  store: string;
  url: string;
  /** Current price at this store, whole rupees. */
  price?: number;
}

/** A free-form row for anything the structured fields do not cover, filed under one of the kind's spec groups. */
export interface ExtraSpec<Group extends string = string> {
  group: Group;
  label: string;
  value: string;
}

export const READER_REVIEW_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type ReaderReviewStatus = (typeof READER_REVIEW_STATUSES)[number];

/** Field limits shared by the zod schemas and the forms' maxLength attributes, for every kind. */
export const DEVICE_LIMITS = {
  brand: 40,
  model: 80,
  slug: 80,
  tagline: 140,
  headline: 32,
  imageAlt: 200,
  shortText: 80,
  longText: 200,
  variants: 12,
  colors: 12,
  stores: 10,
  extras: 60,
  listItems: 8,
  listItem: 140,
  verdict: 600,
  reviewHtml: 200_000,
  reviewer: 80,
  metaTitle: 120,
  metaDescription: 300,
  aiSourceText: 20_000,
} as const;

export const READER_REVIEW_LIMITS = {
  name: 60,
  title: 100,
  bodyMin: 30,
  bodyMax: 2_000,
} as const;

/** A published reader review as shown on a device page. */
export interface ReaderReview {
  id: string;
  name: string;
  rating: number;
  title: string | null;
  body: string;
  createdAt: string;
}

export interface ReaderReviewStats {
  /** Approved reviews. */
  count: number;
  /** Mean rating, one decimal; 0 when there are none. */
  average: number;
  /** Approved reviews per star, index 0 = 1 star … index 4 = 5 stars. */
  distribution: [number, number, number, number, number];
}

export interface ReaderReviewsData {
  stats: ReaderReviewStats;
  latest: ReaderReview[];
}

/** What listing cards need, whatever the kind. Dates are ISO strings (the cache serialises values). */
export interface DeviceSummaryBase {
  id: string;
  slug: string;
  brand: string;
  brandSlug: string;
  model: string;
  /** brand + model, without repeating the brand. */
  name: string;
  tagline: string | null;
  imageUrl: string | null;
  imageAlt: string | null;
  palette: string;
  score: number | null;
  priceFrom: number | null;
  launchDate: string | null;
  publishedAt: string | null;
  updatedAt: string;
  /** One line of key specs for cards and descriptions. */
  keyLine: string;
  /** Body colour for the generated illustration: the first colour, or a neutral grey. */
  colorHex: string;
}

/** Everything a device page shows, whatever the kind; each kind names its spec, variant and sub-score shapes. */
export interface DeviceDetailBase<Specs, V extends Variant, SubScores> extends DeviceSummaryBase {
  headline: string | null;
  specs: Specs;
  variants: V[];
  colors: ColorOption[];
  stores: StoreLink[];
  priceUpdatedAt: string | null;
  subScores: SubScores;
  verdict: string | null;
  pros: string[];
  cons: string[];
  /** Sanitised and image-optimised; empty string when there is no full review. */
  reviewHtml: string;
  reviewer: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  ogImageUrl: string | null;
  noindex: boolean;
  published: boolean;
  createdAt: string;
  readerReviews: ReaderReviewsData;
}

/** The fields every device page's review section, prices section and structured data read. */
export type ReviewableDevice = Pick<
  DeviceDetailBase<unknown, Variant, unknown>,
  | 'name'
  | 'model'
  | 'brand'
  | 'slug'
  | 'score'
  | 'verdict'
  | 'pros'
  | 'cons'
  | 'reviewHtml'
  | 'reviewer'
  | 'publishedAt'
  | 'createdAt'
  | 'updatedAt'
  | 'readerReviews'
  | 'stores'
>;

export interface BrandWithCount {
  brand: string;
  brandSlug: string;
  count: number;
}

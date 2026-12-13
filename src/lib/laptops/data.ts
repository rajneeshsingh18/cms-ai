import 'server-only';
import {
  createDeviceQueries,
  summaryBase,
  DEVICES_PER_PAGE,
  type DeviceIndexEntry,
  type SummaryRow,
} from '../devices/data';
import { deviceCacheTags } from '../devices/kinds';
import { DEFAULT_BODY_HEX, laptopKeyLine } from './format';
import { readStoredLaptopSpecs, readStoredLaptopSubScores, readStoredLaptopVariants } from './schema';
import type { LaptopDetail, LaptopSummary } from './types';

/**
 * Public read model for laptop pages (ADR-021): the shared device queries
 * (src/lib/devices/data.ts) bound to `kind = LAPTOP`, with the laptop's own
 * summary (key line, screen size) and detail (specs, configurations, sub-scores).
 */

export { READER_REVIEWS_SHOWN } from '../devices/data';

export const LAPTOP_CACHE_TAGS = {
  laptops: deviceCacheTags('LAPTOP').all,
  laptop: deviceCacheTags('LAPTOP').one,
} as const;

/** Laptops per listing page. Changing it changes every paginated URL, so treat it as stable. */
export const LAPTOPS_PER_PAGE = DEVICES_PER_PAGE;

function toSummary(row: SummaryRow): LaptopSummary {
  const specs = readStoredLaptopSpecs(row.specs);
  return {
    ...summaryBase(row, laptopKeyLine(specs), DEFAULT_BODY_HEX),
    sizeInches: specs.display?.sizeInches ?? null,
  };
}

const queries = createDeviceQueries<LaptopSummary, LaptopDetail>({
  kind: 'LAPTOP',
  toSummary,
  toDetail: (base, row) => ({
    ...base,
    specs: readStoredLaptopSpecs(row.specs),
    variants: readStoredLaptopVariants(row.variants),
    subScores: readStoredLaptopSubScores(row.subScores),
  }),
});

/** A published laptop with everything its page shows. One lookup per request (React cache). */
export const getLaptopBySlug = queries.getBySlug;

/** Any laptop, published or not, for the admin's draft-mode preview. Never cached. */
export const getLaptopPreview = queries.getPreview;

/** The current slug of a published laptop that used to live at `slug` (for a 308 redirect), or null. */
export const getLaptopRedirect = queries.getRedirect;

export interface LaptopPage {
  laptops: LaptopSummary[];
  page: number;
  totalPages: number;
  total: number;
}

/** One page of published laptops, newest launch first. `page` is 1-based. */
export async function getPublishedLaptopsPage(page: number): Promise<LaptopPage> {
  const { items, ...rest } = await queries.getPublishedPage(page);
  return { laptops: items, ...rest };
}

/** The newest published laptops, for the home page strip. */
export const getLatestLaptops = queries.getLatest;

/** Brands with at least one published laptop, most laptops first. */
export const getLaptopBrands = queries.getBrands;

export interface BrandLaptops {
  brand: string;
  brandSlug: string;
  laptops: LaptopSummary[];
}

/** Published laptops of one brand, newest first; null when the brand has none (the page 404s). */
export async function getBrandLaptops(brandSlug: string): Promise<BrandLaptops | null> {
  const data = await queries.getBrandDevices(brandSlug);
  return data ? { brand: data.brand, brandSlug: data.brandSlug, laptops: data.items } : null;
}

/** Up to `limit` alternatives: same brand first, then the closest in price. */
export const getRelatedLaptops = queries.getRelated;

export type LaptopIndexEntry = DeviceIndexEntry;

/** Every published laptop, for generateStaticParams and the sitemap (which skips `noindex` laptops). */
export const getPublishedLaptopEntries = queries.getPublishedEntries;

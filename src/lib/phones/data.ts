import 'server-only';
import {
  createDeviceQueries,
  summaryBase,
  DEVICES_PER_PAGE,
  type DeviceIndexEntry,
  type SummaryRow,
} from '../devices/data';
import { deviceCacheTags } from '../devices/kinds';
import { DEFAULT_BODY_HEX, keyLine, rearCameras } from './format';
import { readStoredSpecs, readStoredSubScores, readStoredVariants } from './schema';
import type { PhoneDetail, PhoneSummary } from './types';

/**
 * Public read model for phone pages (ADR-016): the shared device queries
 * (src/lib/devices/data.ts, ADR-021) bound to `kind = PHONE`, with the phone's
 * own summary (key line, lens count) and detail (specs, variants, sub-scores).
 * Every export keeps the name and shape the pages and tests have always used.
 */

export { READER_REVIEWS_SHOWN } from '../devices/data';

export const PHONE_CACHE_TAGS = {
  phones: deviceCacheTags('PHONE').all,
  phone: deviceCacheTags('PHONE').one,
} as const;

/** Phones per listing page. Changing it changes every paginated URL, so treat it as stable. */
export const PHONES_PER_PAGE = DEVICES_PER_PAGE;

function toSummary(row: SummaryRow): PhoneSummary {
  const specs = readStoredSpecs(row.specs);
  return { ...summaryBase(row, keyLine(specs), DEFAULT_BODY_HEX), rearLensCount: rearCameras(specs).length };
}

const queries = createDeviceQueries<PhoneSummary, PhoneDetail>({
  kind: 'PHONE',
  toSummary,
  toDetail: (base, row) => ({
    ...base,
    specs: readStoredSpecs(row.specs),
    variants: readStoredVariants(row.variants),
    subScores: readStoredSubScores(row.subScores),
  }),
});

/**
 * A published phone with everything its page shows, including approved reader
 * reviews. React `cache` shares one lookup between generateMetadata, the page
 * and the OG image in a request.
 */
export const getPhoneBySlug = queries.getBySlug;

/** Any phone, published or not, for the admin's draft-mode preview. Never cached. */
export const getPhonePreview = queries.getPreview;

/** The current slug of a published phone that used to live at `slug` (for a 308 redirect), or null. */
export const getPhoneRedirect = queries.getRedirect;

export interface PhonePage {
  phones: PhoneSummary[];
  page: number;
  totalPages: number;
  total: number;
}

/** One page of published phones, newest launch first. `page` is 1-based. */
export async function getPublishedPhonesPage(page: number): Promise<PhonePage> {
  const { items, ...rest } = await queries.getPublishedPage(page);
  return { phones: items, ...rest };
}

/** The newest published phones, for the home page strip. */
export const getLatestPhones = queries.getLatest;

/** Brands with at least one published phone, most phones first. */
export const getPhoneBrands = queries.getBrands;

export interface BrandPhones {
  brand: string;
  brandSlug: string;
  phones: PhoneSummary[];
}

/** Published phones of one brand, newest first; null when the brand has none (the page 404s). */
export async function getBrandPhones(brandSlug: string): Promise<BrandPhones | null> {
  const data = await queries.getBrandDevices(brandSlug);
  return data ? { brand: data.brand, brandSlug: data.brandSlug, phones: data.items } : null;
}

/** Up to `limit` alternatives: other phones from the same brand first, then the phones closest in price. */
export const getRelatedPhones = queries.getRelated;

export type PhoneIndexEntry = DeviceIndexEntry;

/** Every published phone, for generateStaticParams and the sitemap (which skips `noindex` phones). */
export const getPublishedPhoneEntries = queries.getPublishedEntries;

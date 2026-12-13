import 'server-only';
import { cache } from 'react';
import { unstable_cache } from 'next/cache';
import { Prisma, type Phone } from '@prisma/client';
import { getEnv } from '../env';
import { prepareBodyImages } from '../images';
import { logger } from '../logger';
import { tagStores } from '../phones/affiliate';
import { prisma } from '../prisma';
import { sanitizePostHtml } from '../sanitize';
import { siteConfig } from '../site';
import { deviceName, readerReviewStats } from './format';
import { DEVICE_KIND_INFO, deviceCacheTags, type DeviceKind } from './kinds';
import { DEVICE_SLUG_PATTERN, readStoredColors, readStoredStores } from './schema';
import {
  DEVICE_LIMITS,
  type BrandWithCount,
  type DeviceDetailBase,
  type DeviceSummaryBase,
  type ReaderReview,
  type ReaderReviewsData,
  type Variant,
} from './types';

/**
 * Public read model shared by every device kind (ADR-016, ADR-021). Same
 * contract as posts.ts (ADR-003): every query is cached with tags and returns
 * plain JSON (dates as ISO strings), and admin edits purge exactly what
 * changed through `revalidateDeviceContent()` in src/lib/revalidate.ts.
 *
 * `createDeviceQueries` binds the queries to one kind: every query filters on
 * `kind`, so phones never show in /laptops and laptops never show in /phones,
 * and each kind maps rows to its own summary and detail shapes.
 *
 * Until `prisma db push` creates the tables on a database, every query here
 * returns an empty result instead of throwing (Prisma error P2021). A deploy
 * that ships this code before the schema change still builds, and the rest of
 * the site keeps working.
 */

/** Devices per listing page. Changing it changes every paginated URL, so treat it as stable. */
export const DEVICES_PER_PAGE = 12;

/** Approved reader reviews shown on a device page, newest first. */
export const READER_REVIEWS_SHOWN = 10;

/** Brand hubs are not paginated yet. The paginated index still links every device. */
const BRAND_PAGE_LIMIT = 96;

const CACHE = { revalidate: siteConfig.revalidateSeconds };
const NEWEST_FIRST = [
  { launchDate: { sort: 'desc', nulls: 'last' } },
  { publishedAt: { sort: 'desc', nulls: 'last' } },
  { id: 'desc' },
] satisfies Prisma.PhoneOrderByWithRelationInput[];

/** URL segments that can never match a device or brand: rejected before they reach the cache or the database. */
export function isPlausibleSlug(value: string, max: number = DEVICE_LIMITS.slug): boolean {
  return value.length > 0 && value.length <= max && DEVICE_SLUG_PATTERN.test(value);
}

function isMissingTable(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2021';
}

export const summarySelect = {
  id: true,
  slug: true,
  brand: true,
  brandSlug: true,
  model: true,
  tagline: true,
  imageUrl: true,
  imageAlt: true,
  palette: true,
  score: true,
  priceFrom: true,
  launchDate: true,
  publishedAt: true,
  updatedAt: true,
  specs: true,
  colors: true,
} satisfies Prisma.PhoneSelect;

export type SummaryRow = Prisma.PhoneGetPayload<{ select: typeof summarySelect }>;

const iso = (date: Date | null): string | null => (date ? date.toISOString() : null);

/** The summary fields every kind shares; the kind adds its key line and drawing facts. */
export function summaryBase(row: SummaryRow, keyLine: string, fallbackHex: string): DeviceSummaryBase {
  return {
    id: row.id,
    slug: row.slug,
    brand: row.brand,
    brandSlug: row.brandSlug,
    model: row.model,
    name: deviceName(row.brand, row.model),
    tagline: row.tagline,
    imageUrl: row.imageUrl,
    imageAlt: row.imageAlt,
    palette: row.palette,
    score: row.score,
    priceFrom: row.priceFrom,
    launchDate: iso(row.launchDate),
    publishedAt: iso(row.publishedAt),
    updatedAt: row.updatedAt.toISOString(),
    keyLine,
    colorHex: readStoredColors(row.colors)[0]?.hex ?? fallbackHex,
  };
}

/** A summary plus every detail field that does not depend on the kind. */
export type DetailBase<S extends DeviceSummaryBase> = S &
  Omit<DeviceDetailBase<unknown, Variant, unknown>, 'specs' | 'variants' | 'subScores'>;

async function loadReaderReviews(deviceId: string): Promise<ReaderReviewsData> {
  const approved = { phoneId: deviceId, status: 'approved' } satisfies Prisma.PhoneReviewWhereInput;
  const [groups, rows] = await Promise.all([
    prisma.phoneReview.groupBy({ by: ['rating'], where: approved, _count: { _all: true } }),
    prisma.phoneReview.findMany({
      where: approved,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: READER_REVIEWS_SHOWN,
      select: { id: true, name: true, rating: true, title: true, body: true, createdAt: true },
    }),
  ]);
  const latest: ReaderReview[] = rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
  return { stats: readerReviewStats(groups.map((g) => ({ rating: g.rating, count: g._count._all }))), latest };
}

export interface DeviceQueryConfig<S extends DeviceSummaryBase, D> {
  kind: DeviceKind;
  /** The kind's summary: name, key line and drawing facts from the stored JSON. */
  toSummary: (row: SummaryRow) => S;
  /** Adds the kind's specs, variants and sub-scores to the shared detail. */
  toDetail: (base: DetailBase<S>, row: Phone) => D;
}

export interface DevicePage<S> {
  items: S[];
  page: number;
  totalPages: number;
  total: number;
}

export interface BrandDevices<S> {
  brand: string;
  brandSlug: string;
  items: S[];
}

export interface DeviceIndexEntry {
  slug: string;
  brandSlug: string;
  updatedAt: string;
  imageUrl: string | null;
  noindex: boolean;
}

export interface DeviceQueries<S extends DeviceSummaryBase, D> {
  /** A published device with everything its page shows. One lookup per request (React cache). */
  getBySlug: (slug: string) => Promise<D | null>;
  /** Any device, published or not, for the admin's draft-mode preview. Never cached. */
  getPreview: (slug: string) => Promise<D | null>;
  /** The current slug of a published device that used to live at `slug` (for a 308 redirect), or null. */
  getRedirect: (slug: string) => Promise<string | null>;
  /** One page of published devices, newest launch first. `page` is 1-based. */
  getPublishedPage: (page: number) => Promise<DevicePage<S>>;
  /** The newest published devices, for the home page strip. */
  getLatest: (limit: number) => Promise<S[]>;
  /** Brands with at least one published device, most devices first. */
  getBrands: () => Promise<BrandWithCount[]>;
  /** Published devices of one brand, newest first; null when the brand has none (the page 404s). */
  getBrandDevices: (brandSlug: string) => Promise<BrandDevices<S> | null>;
  /** Up to `limit` alternatives: same brand first, then the closest in price. */
  getRelated: (id: string, brandSlug: string, priceFrom: number | null, limit?: number) => Promise<S[]>;
  /** Every published device, for generateStaticParams and the sitemap (which skips `noindex` devices). */
  getPublishedEntries: () => Promise<DeviceIndexEntry[]>;
}

/** Builds the cached public queries of one kind. */
export function createDeviceQueries<S extends DeviceSummaryBase, D>({
  kind,
  toSummary,
  toDetail,
}: DeviceQueryConfig<S, D>): DeviceQueries<S, D> {
  const { noun, plural } = DEVICE_KIND_INFO[kind];
  const tags = deviceCacheTags(kind);
  const PUBLISHED = { kind, published: true } satisfies Prisma.PhoneWhereInput;

  /** Runs a query, or returns `empty` while the tables do not exist on this database. */
  async function orEmpty<T>(query: string, run: () => Promise<T>, empty: T): Promise<T> {
    try {
      return await run();
    } catch (error) {
      if (!isMissingTable(error)) throw error;
      logger.warn(`${plural}.table_missing`, { query, fix: 'Run `npx prisma db push` against this database.' });
      return empty;
    }
  }

  async function detail(row: Phone): Promise<D> {
    const [readerReviews, reviewHtml] = await Promise.all([
      loadReaderReviews(row.id),
      // Sanitised again on every render, as for posts (ADR-005): stored HTML is never trusted.
      row.reviewHtml ? prepareBodyImages(sanitizePostHtml(row.reviewHtml, { demoteH1: true, lazyImages: true })) : '',
    ]);
    const base: DetailBase<S> = {
      ...toSummary(row),
      headline: row.headline,
      colors: readStoredColors(row.colors),
      // Amazon links get the site's affiliate tag here, on the way to the page; the admin sees them as saved.
      stores: tagStores(readStoredStores(row.stores), getEnv().AMAZON_ASSOCIATE_TAG),
      priceUpdatedAt: iso(row.priceUpdatedAt),
      verdict: row.verdict,
      pros: row.pros,
      cons: row.cons,
      reviewHtml,
      reviewer: row.reviewer,
      metaTitle: row.metaTitle,
      metaDescription: row.metaDescription,
      ogImageUrl: row.ogImageUrl,
      noindex: row.noindex,
      published: row.published,
      createdAt: row.createdAt.toISOString(),
      readerReviews,
    };
    return toDetail(base, row);
  }

  const getBySlug = cache((slug: string): Promise<D | null> =>
    isPlausibleSlug(slug)
      ? unstable_cache(
          () =>
            orEmpty(
              `${noun}-by-slug`,
              async () => {
                const row = await prisma.phone.findFirst({ where: { slug, ...PUBLISHED } });
                return row ? detail(row) : null;
              },
              null,
            ),
          [`${noun}-by-slug-v1`, slug],
          { ...CACHE, tags: [tags.all, tags.one(slug)] },
        )()
      : Promise.resolve(null),
  );

  const getPreview = cache((slug: string): Promise<D | null> =>
    isPlausibleSlug(slug)
      ? orEmpty(
          `${noun}-preview`,
          async () => {
            const row = await prisma.phone.findUnique({ where: { slug } });
            return row && row.kind === kind ? detail(row) : null;
          },
          null,
        )
      : Promise.resolve(null),
  );

  const getRedirect = unstable_cache(
    (slug: string): Promise<string | null> =>
      isPlausibleSlug(slug)
        ? orEmpty(
            `${noun}-redirect`,
            async () => {
              const row = await prisma.phone.findFirst({
                where: { ...PUBLISHED, previousSlugs: { has: slug } },
                select: { slug: true },
              });
              return row?.slug ?? null;
            },
            null,
          )
        : Promise.resolve(null),
    [`${noun}-redirect-v1`],
    { ...CACHE, tags: [tags.all] },
  );

  const getPublishedPage = unstable_cache(
    (page: number): Promise<DevicePage<S>> =>
      orEmpty(
        `published-${plural}-page`,
        async () => {
          const [rows, total] = await Promise.all([
            prisma.phone.findMany({
              where: PUBLISHED,
              orderBy: NEWEST_FIRST,
              skip: (page - 1) * DEVICES_PER_PAGE,
              take: DEVICES_PER_PAGE,
              select: summarySelect,
            }),
            prisma.phone.count({ where: PUBLISHED }),
          ]);
          return {
            items: rows.map(toSummary),
            page,
            total,
            totalPages: Math.max(1, Math.ceil(total / DEVICES_PER_PAGE)),
          };
        },
        { items: [], page, total: 0, totalPages: 1 },
      ),
    [`published-${plural}-page-v1`],
    { ...CACHE, tags: [tags.all] },
  );

  const getLatest = unstable_cache(
    (limit: number): Promise<S[]> =>
      orEmpty(
        `latest-${plural}`,
        async () =>
          (
            await prisma.phone.findMany({ where: PUBLISHED, orderBy: NEWEST_FIRST, take: limit, select: summarySelect })
          ).map(toSummary),
        [],
      ),
    [`latest-${plural}-v1`],
    { ...CACHE, tags: [tags.all] },
  );

  /**
   * Brand names are grouped by slug, so "OnePlus" and "Oneplus" form one hub,
   * named after the spelling most devices use.
   */
  const getBrands = unstable_cache(
    (): Promise<BrandWithCount[]> =>
      orEmpty(
        `${noun}-brands`,
        async () => {
          const groups = await prisma.phone.groupBy({
            by: ['brandSlug', 'brand'],
            where: PUBLISHED,
            _count: { _all: true },
          });
          const bySlug = new Map<string, { brand: string; count: number; best: number }>();
          for (const group of groups) {
            const n = group._count._all;
            const entry = bySlug.get(group.brandSlug);
            if (!entry) {
              bySlug.set(group.brandSlug, { brand: group.brand, count: n, best: n });
            } else {
              entry.count += n;
              if (n > entry.best) Object.assign(entry, { brand: group.brand, best: n });
            }
          }
          return [...bySlug.entries()]
            .map(([brandSlug, entry]) => ({ brand: entry.brand, brandSlug, count: entry.count }))
            .sort((a, b) => b.count - a.count || a.brand.localeCompare(b.brand));
        },
        [],
      ),
    [`${noun}-brands-v1`],
    { ...CACHE, tags: [tags.all] },
  );

  const getBrandDevices = unstable_cache(
    (brandSlug: string): Promise<BrandDevices<S> | null> =>
      isPlausibleSlug(brandSlug, DEVICE_LIMITS.brand)
        ? orEmpty(
            `brand-${plural}`,
            async () => {
              const rows = await prisma.phone.findMany({
                where: { ...PUBLISHED, brandSlug },
                orderBy: NEWEST_FIRST,
                take: BRAND_PAGE_LIMIT,
                select: summarySelect,
              });
              const first = rows[0];
              return first ? { brand: first.brand, brandSlug, items: rows.map(toSummary) } : null;
            },
            null,
          )
        : Promise.resolve(null),
    [`brand-${plural}-v1`],
    { ...CACHE, tags: [tags.all] },
  );

  const getRelated = unstable_cache(
    (id: string, brandSlug: string, priceFrom: number | null, limit = 4): Promise<S[]> =>
      orEmpty(
        `related-${plural}`,
        async () => {
          const related = await prisma.phone.findMany({
            where: { ...PUBLISHED, brandSlug, id: { not: id } },
            orderBy: NEWEST_FIRST,
            take: limit,
            select: summarySelect,
          });
          if (related.length < limit) {
            const others = await prisma.phone.findMany({
              where: { ...PUBLISHED, id: { notIn: [id, ...related.map((row) => row.id)] } },
              orderBy: NEWEST_FIRST,
              take: 24,
              select: summarySelect,
            });
            const distance = (price: number | null): number =>
              priceFrom === null ? 0 : price === null ? Number.POSITIVE_INFINITY : Math.abs(price - priceFrom);
            // Array.prototype.sort is stable, so newest-first order survives between equal distances.
            related.push(
              ...others.sort((a, b) => distance(a.priceFrom) - distance(b.priceFrom)).slice(0, limit - related.length),
            );
          }
          return related.map(toSummary);
        },
        [],
      ),
    [`related-${plural}-v1`],
    { ...CACHE, tags: [tags.all] },
  );

  const getPublishedEntries = unstable_cache(
    (): Promise<DeviceIndexEntry[]> =>
      orEmpty(
        `${noun}-entries`,
        async () => {
          const rows = await prisma.phone.findMany({
            where: PUBLISHED,
            orderBy: NEWEST_FIRST,
            select: { slug: true, brandSlug: true, updatedAt: true, imageUrl: true, noindex: true },
          });
          return rows.map((row) => ({ ...row, updatedAt: row.updatedAt.toISOString() }));
        },
        [],
      ),
    [`${noun}-entries-v1`],
    { ...CACHE, tags: [tags.all] },
  );

  return {
    getBySlug,
    getPreview,
    getRedirect,
    getPublishedPage,
    getLatest,
    getBrands,
    getBrandDevices,
    getRelated,
    getPublishedEntries,
  };
}

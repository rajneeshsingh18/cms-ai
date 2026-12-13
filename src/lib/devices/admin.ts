import 'server-only';
import { Prisma, type Phone } from '@prisma/client';
import { htmlToText } from '../content';
import { logger } from '../logger';
import { prisma } from '../prisma';
import { sanitizePostHtml } from '../sanitize';
import { deviceName, lowestPrice, toBrandSlug } from './format';
import { DEVICE_KIND_INFO, isDeviceKind, type DeviceKind } from './kinds';
import type { DeviceInputBase } from './schema';
import { readStoredColors, readStoredStores } from './schema';
import type { ColorOption, StoreLink } from './types';

/**
 * Admin-side queries and write helpers shared by every device kind (ADR-016,
 * ADR-021). Server-only: the device managers' pages, their Server Actions and
 * the draft-preview route use these. Public pages read through ./data.ts
 * instead, which is cached.
 *
 * Admin pages are dynamic, so nothing here is cached. Every query tolerates a
 * database without the tables (Prisma P2021) so the admin can show
 * "run `npx prisma db push`" instead of crashing.
 */

/** Old slugs kept per device for 308 redirects. Older entries are dropped first. */
export const MAX_PREVIOUS_SLUGS = 20;

/** A device admin lists at most this many rows (newest edits first). */
export const ADMIN_LIST_LIMIT = 500;

/** Prisma P2021: the table does not exist on this database yet. */
export function isMissingTableError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2021';
}

/** Prisma P2002 on the slug column: another device already uses the URL. */
export function isSlugTakenError(error: unknown): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') return false;
  const target = (error.meta as { target?: unknown } | undefined)?.target;
  // Postgres reports the column list; other drivers report the index name. Phone has no other unique column.
  return Array.isArray(target) ? target.includes('slug') : typeof target === 'string' ? target.includes('slug') : true;
}

/** Prisma P2025: the row to update or delete does not exist (deleted in another tab). */
export function isRecordMissingError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025';
}

/* ------------------------------------------------------------------ reads */

export interface AdminDeviceListItem {
  id: string;
  slug: string;
  brand: string;
  model: string;
  name: string;
  published: boolean;
  noindex: boolean;
  score: number | null;
  priceFrom: number | null;
  updatedAt: string;
  /** Reader reviews of any status, for the delete confirmation. */
  reviewCount: number;
}

/** Every device of one kind for the admin table, newest edit first; null while the tables do not exist. */
export async function listAdminDevices(kind: DeviceKind): Promise<AdminDeviceListItem[] | null> {
  try {
    const rows = await prisma.phone.findMany({
      where: { kind },
      orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      take: ADMIN_LIST_LIMIT,
      select: {
        id: true,
        slug: true,
        brand: true,
        model: true,
        published: true,
        noindex: true,
        score: true,
        priceFrom: true,
        updatedAt: true,
        _count: { select: { readerReviews: true } },
      },
    });
    return rows.map(({ _count, updatedAt, ...row }) => ({
      ...row,
      name: deviceName(row.brand, row.model),
      updatedAt: updatedAt.toISOString(),
      reviewCount: _count.readerReviews,
    }));
  } catch (error) {
    if (!isMissingTableError(error)) throw error;
    logger.warn(`${DEVICE_KIND_INFO[kind].plural}.table_missing`, {
      query: 'admin-list',
      fix: 'Run `npx prisma db push`.',
    });
    return null;
  }
}

/** The edit form's fields that every kind shares, as plain JSON (dates as ISO strings, JSON columns validated). */
export interface AdminDeviceRecordBase {
  id: string;
  slug: string;
  previousSlugs: string[];
  brand: string;
  model: string;
  tagline: string | null;
  published: boolean;
  publishedAt: string | null;
  launchDate: string | null;
  imageUrl: string | null;
  imageAlt: string | null;
  palette: string;
  headline: string | null;
  colors: ColorOption[];
  stores: StoreLink[];
  priceUpdatedAt: string | null;
  score: number | null;
  verdict: string | null;
  pros: string[];
  cons: string[];
  /** As stored (sanitised on write). */
  reviewHtml: string | null;
  reviewer: string | null;
  metaTitle: string | null;
  metaDescription: string | null;
  ogImageUrl: string | null;
  noindex: boolean;
  createdAt: string;
  updatedAt: string;
}

const iso = (date: Date | null): string | null => (date ? date.toISOString() : null);

export function toAdminRecordBase(row: Phone): AdminDeviceRecordBase {
  return {
    id: row.id,
    slug: row.slug,
    previousSlugs: row.previousSlugs,
    brand: row.brand,
    model: row.model,
    tagline: row.tagline,
    published: row.published,
    publishedAt: iso(row.publishedAt),
    launchDate: iso(row.launchDate),
    imageUrl: row.imageUrl,
    imageAlt: row.imageAlt,
    palette: row.palette,
    headline: row.headline,
    colors: readStoredColors(row.colors),
    stores: readStoredStores(row.stores),
    priceUpdatedAt: iso(row.priceUpdatedAt),
    score: row.score,
    verdict: row.verdict,
    pros: row.pros,
    cons: row.cons,
    reviewHtml: row.reviewHtml,
    reviewer: row.reviewer,
    metaTitle: row.metaTitle,
    metaDescription: row.metaDescription,
    ogImageUrl: row.ogImageUrl,
    noindex: row.noindex,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** The raw row of one device of `kind`; null when it does not exist, is another kind, or the tables do not exist. */
export async function getAdminDeviceRow(kind: DeviceKind, id: string): Promise<Phone | null> {
  try {
    const row = await prisma.phone.findUnique({ where: { id } });
    return row && row.kind === kind ? row : null;
  } catch (error) {
    if (!isMissingTableError(error)) throw error;
    logger.warn(`${DEVICE_KIND_INFO[kind].plural}.table_missing`, {
      query: 'admin-device',
      fix: 'Run `npx prisma db push`.',
    });
    return null;
  }
}

/** False while the device tables do not exist yet (before `npx prisma db push`). */
export async function deviceTablesExist(): Promise<boolean> {
  try {
    await prisma.phone.findFirst({ select: { id: true } });
    return true;
  } catch (error) {
    if (!isMissingTableError(error)) throw error;
    return false;
  }
}

/** The kind and current slug of any device (draft or published), for the draft-mode preview route. */
export async function getDeviceSlugById(id: string): Promise<{ kind: DeviceKind; slug: string } | null> {
  try {
    const row = await prisma.phone.findUnique({ where: { id }, select: { slug: true, kind: true } });
    if (!row) return null;
    // Rows read by a client generated before the column existed carry no kind: they are phones.
    return { kind: isDeviceKind(row.kind) ? row.kind : 'PHONE', slug: row.slug };
  } catch (error) {
    if (!isMissingTableError(error)) throw error;
    return null;
  }
}

export interface DeviceKindCounts {
  published: number;
  drafts: number;
}

export interface DeviceDashboardCounts {
  phones: DeviceKindCounts;
  laptops: DeviceKindCounts;
  pendingReviews: number;
}

/** Counts for the admin dashboard; null while the device tables do not exist. */
export async function getDeviceDashboardCounts(): Promise<DeviceDashboardCounts | null> {
  try {
    const [groups, pendingReviews] = await Promise.all([
      prisma.phone.groupBy({ by: ['kind', 'published'], _count: { _all: true } }),
      prisma.phoneReview.count({ where: { status: 'pending' } }),
    ]);
    const counts: DeviceDashboardCounts = {
      phones: { published: 0, drafts: 0 },
      laptops: { published: 0, drafts: 0 },
      pendingReviews,
    };
    for (const group of groups) {
      const bucket = group.kind === 'LAPTOP' ? counts.laptops : counts.phones;
      bucket[group.published ? 'published' : 'drafts'] += group._count._all;
    }
    return counts;
  } catch (error) {
    if (!isMissingTableError(error)) throw error;
    logger.warn('devices.table_missing', { query: 'dashboard-counts', fix: 'Run `npx prisma db push`.' });
    return null;
  }
}

/* ----------------------------------------------------------------- writes */

/**
 * The slug history after a save. When a device that has ever been public moves
 * to a new URL, its old slug is kept so the old URL can 308-redirect. The new
 * slug is never in its own history (a rename back simply reclaims it).
 */
export function nextPreviousSlugs(
  current: readonly string[],
  oldSlug: string | null,
  newSlug: string,
  wasPublic: boolean,
): string[] {
  const history = wasPublic && oldSlug && oldSlug !== newSlug ? [...current, oldSlug] : [...current];
  const unique = [...new Set(history)].filter((slug) => slug !== newSlug);
  return unique.slice(-MAX_PREVIOUS_SLUGS);
}

/**
 * Drops undefined, null and '' values, then empty objects and arrays, so the
 * JSON columns store only what the admin filled in. `false` and 0 are kept.
 */
export function pruneEmpty(value: unknown): unknown {
  if (Array.isArray(value)) {
    const items = value.map(pruneEmpty).filter((item) => item !== undefined);
    return items.length > 0 ? items : undefined;
  }
  if (value instanceof Date) return value;
  if (value !== null && typeof value === 'object') {
    const entries = Object.entries(value)
      .map(([key, item]) => [key, pruneEmpty(item)] as const)
      .filter(([, item]) => item !== undefined);
    return entries.length > 0 ? Object.fromEntries(entries) : undefined;
  }
  return value === undefined || value === null || value === '' ? undefined : value;
}

/** Rich-text review as stored: sanitised (ADR-005), or null when the editor is empty (`<p></p>`). */
export function cleanReviewHtml(html: string | undefined): string | null {
  if (!html) return null;
  const clean = sanitizePostHtml(html).trim();
  return htmlToText(clean) === '' && !/<img\b/i.test(clean) ? null : clean;
}

/** The parts of an existing row that decide publishedAt and the slug history. */
export interface ExistingDeviceState {
  slug: string;
  published: boolean;
  publishedAt: Date | null;
  previousSlugs: string[];
}

export type DeviceWriteData = Omit<Prisma.PhoneCreateInput, 'readerReviews'>;

/**
 * Maps a validated admin payload to the columns Prisma writes, for create and
 * update alike. Derived values come from the same helpers the pages use:
 * brandSlug from the brand, priceFrom from variants then stores. The input
 * schema only takes whole-rupee prices, so the Int priceFrom column holds the
 * same number as the variants JSON. publishedAt is set on the first publish
 * and then kept, so the review's datePublished never moves.
 */
export function buildDeviceWriteData(
  kind: DeviceKind,
  input: DeviceInputBase,
  { slug, existing, now }: { slug: string; existing: ExistingDeviceState | null; now: Date },
): DeviceWriteData {
  const wasPublic = Boolean(existing && (existing.published || existing.publishedAt));
  const json = <T>(value: unknown, empty: T): T => (pruneEmpty(value) ?? empty) as T;
  return {
    kind,
    slug,
    previousSlugs: nextPreviousSlugs(existing?.previousSlugs ?? [], existing?.slug ?? null, slug, wasPublic),
    brand: input.brand,
    brandSlug: toBrandSlug(input.brand),
    model: input.model,
    tagline: input.tagline ?? null,
    published: input.published,
    publishedAt: existing?.publishedAt ?? (input.published ? now : null),
    launchDate: input.launchDate ?? null,
    imageUrl: input.imageUrl ?? null,
    imageAlt: input.imageUrl ? (input.imageAlt ?? null) : null,
    palette: input.palette,
    headline: input.headline ?? null,
    specs: json<Prisma.InputJsonObject>(input.specs, {}),
    variants: json<Prisma.InputJsonArray>(input.variants, []),
    colors: json<Prisma.InputJsonArray>(input.colors, []),
    stores: json<Prisma.InputJsonArray>(input.stores, []),
    priceFrom: lowestPrice(input.variants, input.stores),
    priceUpdatedAt: input.priceUpdatedAt ?? null,
    score: input.score ?? null,
    subScores: json<Prisma.InputJsonObject>(input.subScores, {}),
    verdict: input.verdict ?? null,
    pros: input.pros,
    cons: input.cons,
    reviewHtml: cleanReviewHtml(input.reviewHtml),
    reviewer: input.reviewer ?? null,
    metaTitle: input.metaTitle ?? null,
    metaDescription: input.metaDescription ?? null,
    ogImageUrl: input.ogImageUrl ?? null,
    noindex: input.noindex,
  };
}

/**
 * Every public URL a save or delete can change: the old and new slug and the
 * slugs that redirect to them (their cached 308s must point at the new URL).
 */
export function affectedSlugs(...groups: readonly (readonly (string | null | undefined)[])[]): string[] {
  return [...new Set(groups.flat().filter((slug): slug is string => Boolean(slug)))];
}

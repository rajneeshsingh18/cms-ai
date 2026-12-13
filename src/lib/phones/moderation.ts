import 'server-only';
import { Prisma } from '@prisma/client';
import { logger } from '../logger';
import { prisma } from '../prisma';
import { deviceName } from '../devices/format';
import { isDeviceKind, type DeviceKind } from '../devices/kinds';
import { READER_REVIEW_STATUSES, type ReaderReviewStatus } from './types';

/**
 * Admin moderation of reader reviews (ADR-020): the queue at
 * /dashboard/reviews and the changes behind its buttons. Reviews of phones
 * and laptops share one table (ADR-021); each entry says which kind it is so
 * the queue can link to the right public page and editor.
 *
 * Uncached on purpose: admin pages are dynamic, and every caller has already
 * checked the admin session (getAdminSession / requireAdminPage). Public pages
 * read approved reviews through src/lib/phones/data.ts, and the Server
 * Actions that call these mutations purge them with revalidatePhoneContent().
 */

/** Reviews per page of the moderation queue. */
export const MODERATION_PAGE_SIZE = 20;

export type ReviewCounts = Record<ReaderReviewStatus, number>;

export interface ModerationReview {
  id: string;
  name: string;
  rating: number;
  title: string | null;
  body: string;
  status: ReaderReviewStatus;
  createdAt: Date;
  /** The reviewed device, of either kind. */
  device: {
    kind: DeviceKind;
    id: string;
    slug: string;
    /** Brand + model, as on the public page. */
    name: string;
    published: boolean;
  };
}

export interface ModerationQueue {
  status: ReaderReviewStatus;
  reviews: ModerationReview[];
  counts: ReviewCounts;
  /** 1-based, clamped to the pages that exist. */
  page: number;
  totalPages: number;
}

/** What a status change or deletion touched, so the caller can purge exactly the pages that show it. */
export interface ReviewChange {
  reviewId: string;
  /** The reviewed device's kind: decides which public pages to purge. */
  kind: DeviceKind;
  phoneSlug: string;
  phonePublished: boolean;
  /** The status before the change, as stored. */
  previous: string;
  /** The status after it; null when the review was deleted. */
  next: ReaderReviewStatus | null;
}

/** Prisma P2021: the PhoneReview table does not exist yet (`prisma db push` has not been run). */
export function isMissingTableError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2021';
}

/** Prisma P2025: the record was deleted before the update or delete ran. */
function isNotFoundError(error: unknown): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025';
}

const EMPTY_COUNTS: ReviewCounts = { pending: 0, approved: 0, rejected: 0 };

function isReviewStatus(value: string): value is ReaderReviewStatus {
  return (READER_REVIEW_STATUSES as readonly string[]).includes(value);
}

async function countByStatus(): Promise<ReviewCounts> {
  const groups = await prisma.phoneReview.groupBy({ by: ['status'], _count: { _all: true } });
  const counts = { ...EMPTY_COUNTS };
  for (const group of groups) {
    if (isReviewStatus(group.status)) counts[group.status] = group._count._all;
  }
  return counts;
}

/** Reviews per status, for the dashboard; null while the table does not exist. */
export async function getReviewCounts(): Promise<ReviewCounts | null> {
  try {
    return await countByStatus();
  } catch (error) {
    if (isMissingTableError(error)) return null;
    logger.error('reviews.count_failed', { error });
    throw error;
  }
}

/**
 * One page of reviews in one status, newest first, with the count of every
 * status for the filter tabs. Returns null while the table does not exist, so
 * the page can say how to create it instead of crashing.
 */
export async function getModerationQueue(
  status: ReaderReviewStatus,
  requestedPage: number,
): Promise<ModerationQueue | null> {
  try {
    const counts = await countByStatus();
    const totalPages = Math.max(1, Math.ceil(counts[status] / MODERATION_PAGE_SIZE));
    const page = Math.min(Math.max(1, Math.floor(requestedPage) || 1), totalPages);
    const rows = await prisma.phoneReview.findMany({
      where: { status },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip: (page - 1) * MODERATION_PAGE_SIZE,
      take: MODERATION_PAGE_SIZE,
      select: {
        id: true,
        name: true,
        rating: true,
        title: true,
        body: true,
        createdAt: true,
        phone: { select: { id: true, kind: true, slug: true, brand: true, model: true, published: true } },
      },
    });
    return {
      status,
      counts,
      page,
      totalPages,
      reviews: rows.map(({ phone, ...review }) => ({
        ...review,
        status,
        device: {
          kind: kindOf(phone.kind),
          id: phone.id,
          slug: phone.slug,
          name: deviceName(phone.brand, phone.model),
          published: phone.published,
        },
      })),
    };
  } catch (error) {
    if (isMissingTableError(error)) return null;
    logger.error('reviews.load_failed', { error, status });
    throw error;
  }
}

const changeSelect = {
  status: true,
  phone: { select: { slug: true, published: true, kind: true } },
} satisfies Prisma.PhoneReviewSelect;

/** A row's kind; rows read without one (an older client) are phones. */
function kindOf(value: unknown): DeviceKind {
  return isDeviceKind(value) ? value : 'PHONE';
}

/** Reads before giving up when other moderators keep changing the same review. */
const STATUS_CHANGE_ATTEMPTS = 3;

/**
 * Sets a review's status. Returns null when the review does not exist.
 * Setting the status it already has changes nothing but still reports it,
 * so a double click is harmless.
 *
 * The write only matches the status just read (compare-and-set), so
 * `previous` is always the status this call replaced. If two moderators act
 * on one review at once, the later write sees the earlier decision: rejecting
 * a review someone has just approved reports approved → rejected, and the
 * caller purges the page.
 */
export async function setReaderReviewStatus(id: string, status: ReaderReviewStatus): Promise<ReviewChange | null> {
  for (let attempt = 0; attempt < STATUS_CHANGE_ATTEMPTS; attempt += 1) {
    const current = await prisma.phoneReview.findUnique({ where: { id }, select: changeSelect });
    if (!current) return null;
    if (current.status !== status) {
      const { count } = await prisma.phoneReview.updateMany({
        where: { id, status: current.status },
        data: { status },
      });
      // Changed or deleted since the read: read it again.
      if (count === 0) continue;
    }
    return {
      reviewId: id,
      kind: kindOf(current.phone.kind),
      phoneSlug: current.phone.slug,
      phonePublished: current.phone.published,
      previous: current.status,
      next: status,
    };
  }
  throw new Error('The review kept changing while its status was being set.');
}

/** Deletes a review for good. Returns null when it was already gone. */
export async function deleteReaderReview(id: string): Promise<ReviewChange | null> {
  try {
    const deleted = await prisma.phoneReview.delete({ where: { id }, select: changeSelect });
    return {
      reviewId: id,
      kind: kindOf(deleted.phone.kind),
      phoneSlug: deleted.phone.slug,
      phonePublished: deleted.phone.published,
      previous: deleted.status,
      next: null,
    };
  } catch (error) {
    if (isNotFoundError(error)) return null;
    throw error;
  }
}

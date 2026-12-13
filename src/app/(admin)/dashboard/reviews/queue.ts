import { READER_REVIEW_STATUSES, type ReaderReviewStatus } from '@/lib/phones/types';

/**
 * Pure helpers for the reader-review moderation queue (ADR-020): which tab a
 * URL asks for, the URL of each tab and page, which buttons each review gets,
 * and whether a change reaches a public page. Shared by the page, its client
 * buttons and its Server Actions; unit tested in tests/unit/phones-reviews.test.ts.
 */

export const REVIEWS_ADMIN_PATH = '/dashboard/reviews';

/** The queue opens on pending reviews: the ones waiting for a decision. */
export const DEFAULT_STATUS: ReaderReviewStatus = 'pending';

export const STATUS_LABELS: Record<ReaderReviewStatus, string> = {
  pending: 'Pending',
  approved: 'Approved',
  rejected: 'Rejected',
};

export function isReviewStatus(value: unknown): value is ReaderReviewStatus {
  return typeof value === 'string' && (READER_REVIEW_STATUSES as readonly string[]).includes(value);
}

/** The tab from `?status=`: pending when it is missing or unknown (the first value wins if repeated). */
export function parseStatusFilter(value: string | string[] | undefined): ReaderReviewStatus {
  const raw = Array.isArray(value) ? value[0] : value;
  return isReviewStatus(raw) ? raw : DEFAULT_STATUS;
}

/** The URL of a tab and page. Defaults are left out, so each view has exactly one URL. */
export function reviewsHref(status: ReaderReviewStatus, page = 1): string {
  const params = new URLSearchParams();
  if (status !== DEFAULT_STATUS) params.set('status', status);
  if (page > 1) params.set('page', String(page));
  const query = params.toString();
  return query ? `${REVIEWS_ADMIN_PATH}?${query}` : REVIEWS_ADMIN_PATH;
}

/** The status changes offered for a review: approve or reject what is waiting, and reverse either decision. */
export function statusActions(status: ReaderReviewStatus): ReaderReviewStatus[] {
  switch (status) {
    case 'pending':
      return ['approved', 'rejected'];
    case 'approved':
      return ['rejected'];
    case 'rejected':
      return ['approved'];
  }
}

/** Button labels for the status a button moves a review to. */
export const ACTION_LABELS: Record<ReaderReviewStatus, string> = {
  approved: 'Approve',
  rejected: 'Reject',
  pending: 'Back to pending',
};

export interface PublicImpact {
  /** Only changes the toast's wording: purging does not depend on it. */
  phonePublished: boolean;
  /** Status before the change, as stored. */
  previous: string;
  /** Status after it; null when the review was deleted. */
  next: ReaderReviewStatus | null;
}

/**
 * Whether a change can alter what readers see, and so needs the phone's
 * public caches purged: only approved reviews are shown and counted in the
 * rating, so anything that touches an approved review does (approving,
 * un-approving, deleting one). Pending ↔ rejected changes no public page.
 * Draft phones are purged too: it costs nothing and leaves no stale cache
 * behind if the phone is published in the meantime.
 */
export function touchesPublicPage({ previous, next }: PublicImpact): boolean {
  return previous !== next && (previous === 'approved' || next === 'approved');
}

/** The toast after a successful change. */
export function moderationMessage({ phonePublished, previous, next }: PublicImpact): string {
  if (next === null) {
    return previous === 'approved' && phonePublished
      ? 'Review deleted and removed from the phone page.'
      : 'Review deleted.';
  }
  if (previous === next) return `The review was already ${STATUS_LABELS[next].toLowerCase()}.`;
  if (next === 'approved') {
    return phonePublished
      ? 'Review approved. It now shows on the phone page.'
      : 'Review approved. It will show when the phone is published.';
  }
  if (next === 'rejected') {
    return previous === 'approved' && phonePublished
      ? 'Review rejected and removed from the phone page.'
      : 'Review rejected.';
  }
  return 'Review moved back to pending.';
}

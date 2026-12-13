'use server';

import { z } from 'zod';
import { getAdminSession } from '@/lib/auth';
import { logger } from '@/lib/logger';
import {
  deleteReaderReview,
  isMissingTableError,
  setReaderReviewStatus,
  type ReviewChange,
} from '@/lib/phones/moderation';
import { READER_REVIEW_STATUSES } from '@/lib/phones/types';
import { revalidateDeviceAdminViews, revalidateDeviceContent } from '@/lib/revalidate';
import { moderationMessage, touchesPublicPage } from './queue';

/**
 * Reader-review moderation (ADR-020). Same rules as every admin action:
 * session first, validated input, typed results. The device's public pages
 * (of its own kind, ADR-021) are purged only when the change can alter them
 * (it touches an approved review: see touchesPublicPage); the admin lists are
 * always refreshed.
 */

export interface ReviewModerationResult {
  success?: string;
  error?: string;
}

const NOT_AUTHORISED: ReviewModerationResult = { error: 'Not authorised. Please sign in again.' };
const TABLE_MISSING: ReviewModerationResult = {
  error: 'The reader reviews table does not exist on this database yet. Run `npx prisma db push`.',
};
const GONE: ReviewModerationResult = { error: 'That review no longer exists. Refresh the page.' };

const reviewIdSchema = z.string().uuid();
const statusSchema = z.enum(READER_REVIEW_STATUSES);

function readId(formData: FormData): string | null {
  const parsed = reviewIdSchema.safeParse(formData.get('reviewId'));
  return parsed.success ? parsed.data : null;
}

function refresh(change: ReviewChange): void {
  if (touchesPublicPage(change)) revalidateDeviceContent(change.kind, [change.phoneSlug]);
  revalidateDeviceAdminViews(change.kind);
}

/** Approve, reject or (from either) reverse a decision. FormData: reviewId, status. */
export async function setReaderReviewStatusAction(formData: FormData): Promise<ReviewModerationResult> {
  const session = await getAdminSession();
  if (!session) return NOT_AUTHORISED;
  const reviewId = readId(formData);
  if (!reviewId) return { error: 'Invalid review id.' };
  const status = statusSchema.safeParse(formData.get('status'));
  if (!status.success) return { error: 'Choose approve or reject.' };

  let change: ReviewChange | null;
  try {
    change = await setReaderReviewStatus(reviewId, status.data);
  } catch (error) {
    if (isMissingTableError(error)) return TABLE_MISSING;
    logger.error('review.moderate_failed', { error, reviewId, userId: session.userId });
    return { error: 'Could not update the review. Refresh the page and try again.' };
  }
  if (!change) return GONE;

  logger.info('review.moderated', { reviewId, from: change.previous, to: change.next, userId: session.userId });
  refresh(change);
  return { success: moderationMessage(change) };
}

/** Deletes a review for good (spam, personal data). FormData: reviewId. */
export async function deleteReaderReviewAction(formData: FormData): Promise<ReviewModerationResult> {
  const session = await getAdminSession();
  if (!session) return NOT_AUTHORISED;
  const reviewId = readId(formData);
  if (!reviewId) return { error: 'Invalid review id.' };

  let change: ReviewChange | null;
  try {
    change = await deleteReaderReview(reviewId);
  } catch (error) {
    if (isMissingTableError(error)) return TABLE_MISSING;
    logger.error('review.delete_failed', { error, reviewId, userId: session.userId });
    return { error: 'Could not delete the review. Refresh the page and try again.' };
  }
  if (!change) return GONE;

  logger.info('review.deleted', { reviewId, from: change.previous, userId: session.userId });
  refresh(change);
  return { success: moderationMessage(change) };
}

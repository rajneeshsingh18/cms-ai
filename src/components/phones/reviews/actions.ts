'use server';

import { Prisma } from '@prisma/client';
import { headers } from 'next/headers';
import { clientAddress } from '@/lib/client-address';
import { logger } from '@/lib/logger';
import { readerReviewInputSchema } from '@/lib/phones/schema';
import type { ReaderReviewStatus } from '@/lib/phones/types';
import { prisma } from '@/lib/prisma';
import { reviewGlobalRateLimiter, reviewRateLimiter } from '@/lib/rate-limit';
import { firstErrors } from '@/lib/validation';
import type { ReviewFormState } from './form-state';
import { readReviewSubmission, reviewFieldErrors, waitText } from './submission';

const PHONE_UNAVAILABLE = 'This phone is not taking reviews right now. Reload the page and try again.';

function prismaCode(error: unknown): string | undefined {
  return error instanceof Prisma.PrismaClientKnownRequestError ? error.code : undefined;
}

/**
 * The public reader-review form's Server Action (ADR-020), modelled on
 * sendContactMessage (src/app/(public)/contact/actions.ts).
 *
 * There is no session to check, so the defences are: a honeypot field, zod
 * validation with length caps, a per-IP and a global rate limit, a check that
 * the phone exists and is published, and moderation: every review is saved as
 * `pending` and only an admin's approval makes it public. Text is stored as
 * plain data and React escapes it wherever it is shown. Logs carry ids and
 * the rating, never the name, the text or the IP address.
 *
 * Nothing public is revalidated here: a pending review changes no page.
 */
export async function submitReaderReview(_previous: ReviewFormState, formData: FormData): Promise<ReviewFormState> {
  const { isBot, values, input } = readReviewSubmission(formData);

  // Honeypot: people never see this field; simple bots fill every input. Pretend it worked.
  if (isBot) {
    logger.info('review.honeypot');
    return { status: 'success' };
  }

  const parsed = readerReviewInputSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors = reviewFieldErrors(firstErrors(parsed.error));
    // Only the hidden phone id failed: the page is stale or the form was tampered with.
    if (Object.keys(fieldErrors).length === 0) return { status: 'error', message: PHONE_UNAVAILABLE, values };
    return {
      status: 'error',
      message: 'Some fields need attention. Fix them and send your review again.',
      fieldErrors,
      values,
    };
  }

  const perClient = reviewRateLimiter(`review:${clientAddress(await headers())}`);
  if (!perClient.success) {
    logger.warn('review.rate_limited', { scope: 'client' });
    return {
      status: 'error',
      message: `You have sent several reviews in a short time. ${waitText(perClient.retryAfterMs)}, then send it again.`,
      values,
    };
  }
  const global = reviewGlobalRateLimiter('review:global');
  if (!global.success) {
    logger.warn('review.rate_limited', { scope: 'global' });
    return {
      status: 'error',
      message: `We are receiving a lot of reviews right now. ${waitText(global.retryAfterMs)}, then send yours again.`,
      values,
    };
  }

  const { phoneId, name, rating, title, body } = parsed.data;
  try {
    const phone = await prisma.phone.findFirst({ where: { id: phoneId, published: true }, select: { id: true } });
    if (!phone) {
      logger.warn('review.phone_unavailable', { phoneId });
      return { status: 'error', message: PHONE_UNAVAILABLE, values };
    }
    const saved = await prisma.phoneReview.create({
      data: { phoneId, name, rating, title: title ?? null, body, status: 'pending' satisfies ReaderReviewStatus },
      select: { id: true },
    });
    logger.info('review.received', { id: saved.id, phoneId, rating });
    return { status: 'success' };
  } catch (error) {
    const code = prismaCode(error);
    if (code === 'P2021') {
      // `prisma db push` has not been run on this database yet.
      logger.warn('review.table_missing', { fix: 'Run `npx prisma db push` against this database.' });
      return { status: 'error', message: 'Reviews are not open on this site yet. Please try again later.', values };
    }
    if (code === 'P2003') {
      // The phone was deleted between the check and the insert.
      logger.warn('review.phone_unavailable', { phoneId });
      return { status: 'error', message: PHONE_UNAVAILABLE, values };
    }
    // Only the error's kind and code: Prisma messages can quote the submitted text.
    logger.error('review.save_failed', { code, errorName: error instanceof Error ? error.name : typeof error });
    return {
      status: 'error',
      message: 'Your review could not be sent right now. Try again in a few minutes.',
      values,
    };
  }
}

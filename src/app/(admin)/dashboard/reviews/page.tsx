import type { Metadata } from 'next';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { requireAdminPage } from '@/lib/auth';
import { parsePageNumber } from '@/lib/content';
import { DEVICE_KIND_INFO, adminDevicePath, devicePath } from '@/lib/devices/kinds';
import { getModerationQueue, type ModerationReview } from '@/lib/phones/moderation';
import { READER_REVIEW_STATUSES, type ReaderReviewStatus } from '@/lib/phones/types';
import ReviewActions from './ReviewActions';
import { STATUS_LABELS, parseStatusFilter, reviewsHref } from './queue';

export const metadata: Metadata = { title: 'Reader reviews' };

interface ReviewsPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

const dateFormat = new Intl.DateTimeFormat('en-US', { dateStyle: 'medium', timeStyle: 'short' });

const BADGE: Record<ReaderReviewStatus, string> = {
  pending: 'border-amber-900 bg-amber-200 text-amber-900',
  approved: 'border-green-900 bg-green-200 text-green-900',
  rejected: 'border-red-900 bg-red-100 text-red-900',
};

const EMPTY: Record<ReaderReviewStatus, string> = {
  pending: 'Nothing is waiting. New reviews from phone and laptop pages appear here for approval.',
  approved: 'No approved reviews yet. Approved reviews show on their device page and count towards its rating.',
  rejected: 'No rejected reviews.',
};

const retroLink =
  'inline-flex min-h-11 items-center rounded-md border-2 border-foreground bg-amber-100 px-4 font-mono text-sm shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-[translate,box-shadow,background-color] hover:translate-x-0.5 hover:translate-y-0.5 hover:bg-amber-200 hover:shadow-none';

function TableMissing(): React.JSX.Element {
  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl font-bold tracking-wide md:text-4xl">Reader reviews</h1>
      <div role="alert" className="rounded-lg border-2 border-foreground bg-amber-100 p-6 font-mono">
        <p className="font-bold">The reader reviews table does not exist on this database yet.</p>
        <p className="mt-2">
          Run <code className="rounded bg-white px-1.5 py-0.5">npx prisma db push</code> once against this database. It
          only adds the new tables; posts, tags and messages are not changed. Until then, the review form on phone pages
          tells readers that reviews are not open yet.
        </p>
      </div>
    </div>
  );
}

function ReviewCard({ review }: { review: ModerationReview }): React.JSX.Element {
  const { device } = review;
  const kind = DEVICE_KIND_INFO[device.kind];
  // Capitalised noun: "Phone" / "Laptop".
  const kindLabel = kind.noun.charAt(0).toUpperCase() + kind.noun.slice(1);
  // The form only sends 1–5, but the column has no check constraint: never let a bad row break the page.
  const filled = Math.min(5, Math.max(0, Math.round(review.rating)));
  return (
    <article>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-serif text-xl font-bold break-words">
            {device.name}
            <span className="ml-2 inline-block rounded-none border-2 border-foreground/60 bg-white px-2 py-0.5 align-middle font-mono text-xs font-bold">
              {kindLabel}
            </span>
          </p>
          <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 font-mono text-sm">
            {device.published ? (
              <a
                href={`${devicePath(device.kind, device.slug)}#reader-reviews`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 underline underline-offset-2 hover:text-foreground/70"
              >
                Public page
                <ExternalLink className="size-3.5" aria-hidden="true" />
                <span className="sr-only">(opens in a new tab)</span>
              </a>
            ) : (
              <span className="text-foreground/80">{kindLabel} not published</span>
            )}
            <Link
              href={adminDevicePath(device.kind, device.id)}
              className="underline underline-offset-2 hover:text-foreground/70"
            >
              Edit {kind.noun}
            </Link>
          </p>
        </div>
        <div className="text-right font-mono text-sm">
          <span className={`inline-block rounded-none border-2 px-2 py-0.5 text-xs font-bold ${BADGE[review.status]}`}>
            {STATUS_LABELS[review.status]}
          </span>
          <p className="mt-1 text-foreground/80">
            <time dateTime={review.createdAt.toISOString()}>{dateFormat.format(review.createdAt)}</time>
          </p>
        </div>
      </div>

      <div className="mt-4 border-t-2 border-foreground/20 pt-4">
        <p className="font-mono">
          <span aria-hidden="true" className="text-lg tracking-widest">
            {'★'.repeat(filled)}
            {'☆'.repeat(5 - filled)}
          </span>{' '}
          <span className="text-sm font-bold">
            {review.rating}/5<span className="sr-only"> stars</span>
          </span>
        </p>
        {review.title ? <p className="mt-2 font-serif text-lg font-bold break-words">{review.title}</p> : null}
        {/* Reader text: plain text, escaped by React, never HTML. */}
        <p className="mt-2 font-mono text-sm leading-relaxed break-words whitespace-pre-wrap">{review.body}</p>
        <p className="mt-3 font-mono text-sm text-foreground/80">
          by <span className="font-bold break-words text-foreground">{review.name}</span>
        </p>
      </div>

      <div className="mt-4 border-t-2 border-foreground/20 pt-4">
        <ReviewActions reviewId={review.id} status={review.status} reviewerName={review.name} />
      </div>
    </article>
  );
}

/**
 * Moderation queue for reader reviews (ADR-020). Opens on pending reviews;
 * tabs switch status through `?status=` (admin pages are dynamic). Only
 * approved reviews reach phone pages and their star rating.
 */
export default async function ReaderReviewsPage({ searchParams }: ReviewsPageProps): Promise<React.JSX.Element> {
  await requireAdminPage();
  const params = await searchParams;
  const status = parseStatusFilter(params.status);
  const queue = await getModerationQueue(status, parsePageNumber(params.page) ?? 1);

  if (queue === null) return <TableMissing />;

  const { counts, reviews, page, totalPages } = queue;

  return (
    <div className="space-y-8">
      <div>
        <h1
          id="reviews-heading"
          tabIndex={-1}
          className="font-serif text-3xl font-bold tracking-wide outline-none md:text-4xl"
        >
          Reader reviews
        </h1>
        <p className="mt-2 max-w-3xl font-mono text-foreground/80">
          {counts.pending === 0
            ? 'No reviews are waiting for approval.'
            : `${counts.pending} ${counts.pending === 1 ? 'review is' : 'reviews are'} waiting for approval.`}{' '}
          Approved reviews show on the phone or laptop page and count towards its star rating in search results;
          rejected ones stay hidden.
        </p>
      </div>

      <nav aria-label="Reviews by status" className="flex flex-wrap gap-2 border-b-2 border-foreground pb-6">
        {READER_REVIEW_STATUSES.map((value) => {
          const current = value === status;
          return (
            <Link
              key={value}
              href={reviewsHref(value)}
              aria-current={current ? 'page' : undefined}
              className={`inline-flex min-h-11 items-center gap-2 rounded-none border-2 border-foreground px-4 font-mono text-sm ${
                current ? 'bg-amber-300 font-bold' : 'bg-white hover:bg-amber-100'
              }`}
            >
              {STATUS_LABELS[value]}
              <span className="tabular-nums">({counts[value]})</span>
            </Link>
          );
        })}
      </nav>

      {reviews.length === 0 ? (
        <p className="rounded-lg border-2 border-dashed border-foreground/40 p-6 font-mono text-foreground/80">
          {EMPTY[status]}
        </p>
      ) : (
        <ul className="space-y-4" aria-label={`${STATUS_LABELS[status]} reviews`}>
          {reviews.map((review) => (
            <li
              key={review.id}
              className={`rounded-lg border-2 border-foreground p-5 shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] ${
                review.status === 'pending' ? 'bg-amber-50' : 'bg-white'
              }`}
            >
              <ReviewCard review={review} />
            </li>
          ))}
        </ul>
      )}

      {totalPages > 1 ? (
        <nav
          aria-label="Pagination"
          className="flex flex-wrap items-center justify-between gap-4 border-t-2 border-foreground pt-6"
        >
          {page > 1 ? (
            <Link href={reviewsHref(status, page - 1)} rel="prev" className={retroLink}>
              ← Newer
            </Link>
          ) : (
            <span />
          )}
          <p className="font-mono text-sm tabular-nums">
            Page {page} of {totalPages}
          </p>
          {page < totalPages ? (
            <Link href={reviewsHref(status, page + 1)} rel="next" className={retroLink}>
              Older →
            </Link>
          ) : (
            <span />
          )}
        </nav>
      ) : null}
    </div>
  );
}

import { Star } from 'lucide-react';
import Countup from '@/components/phones/motion/Countup';
import { formatLongDate } from '@/lib/phones/format';
import type { PhoneDetail, ReaderReview } from '@/lib/phones/types';
import ReviewForm from './ReviewForm';
import Stars from './Stars';
import { nameInitial, ratingCountLabel, ratingDistribution } from './rating';

export interface ReaderReviewsProps {
  phoneId: string;
  /** Full phone name, for headings and labels. */
  phoneName: string;
  data: PhoneDetail['readerReviews'];
}

const WRITE_ID = 'write-review';

const grouped = new Intl.NumberFormat('en-IN');

const secondaryButton =
  'inline-flex h-11 w-full items-center justify-center rounded-full border border-control px-5 font-semibold text-graphite transition-colors hover:border-graphite';

/** The rating summary: the average, the count and the 5→1 distribution. Matches the page's AggregateRating. */
function Summary({ stats }: { stats: PhoneDetail['readerReviews']['stats'] }): React.JSX.Element {
  return (
    <div className="rounded-screen-sm bg-glass p-6 sm:p-8">
      <p className="flex items-end gap-3">
        <Countup
          value={stats.average}
          decimals={1}
          className="font-condensed text-7xl leading-[0.85] font-extrabold tracking-tight"
        />
        <span className="pb-1 text-steel">out of 5</span>
      </p>
      {/* The number above is the text equivalent, so the stars are not read twice. */}
      <Stars value={stats.average} label={null} size="md" className="mt-4" />
      <p className="mt-2 text-sm text-steel tabular-nums">{ratingCountLabel(stats.count)}</p>

      <ul aria-label="Ratings by stars" className="mt-6 space-y-2.5 border-t border-hairline pt-6">
        {ratingDistribution(stats).map((row) => (
          <li key={row.stars} className="grid grid-cols-[2.5rem_minmax(0,1fr)_2.75rem] items-center gap-3 text-sm">
            <span className="inline-flex items-center gap-1 font-semibold tabular-nums">
              {row.stars}
              <span className="sr-only">{row.stars === 1 ? ' star:' : ' stars:'}</span>
              <Star aria-hidden="true" className="size-3.5 fill-current" strokeWidth={1.75} />
            </span>
            <span aria-hidden="true" className="h-2 overflow-hidden rounded-full bg-hairline">
              {/* Final length rendered by the server; PhoneMotion grows it from zero (data-grow). */}
              <span
                data-grow
                className="block h-full bg-graphite"
                style={{ transform: `scaleX(${row.share})`, transformOrigin: 'left' }}
              />
            </span>
            <span className="text-right text-steel tabular-nums">
              {grouped.format(row.count)}
              <span className="sr-only">{row.count === 1 ? ' rating' : ' ratings'}</span>
            </span>
          </li>
        ))}
      </ul>

      <a href={`#${WRITE_ID}`} className={`mt-6 ${secondaryButton}`}>
        Write a review
      </a>
    </div>
  );
}

/** Shown until the first review is approved. */
function EmptyState({ phoneName }: { phoneName: string }): React.JSX.Element {
  return (
    <div className="rounded-screen-sm bg-glass p-6 sm:p-8">
      <Stars value={0} label={null} size="md" />
      <p className="mt-4 font-condensed text-3xl leading-none font-extrabold tracking-tight">No reviews yet</p>
      <p className="mt-3 text-pretty text-steel">
        Have you used the {phoneName}? Be the first to rate it and help other readers decide.
      </p>
      <a href={`#${WRITE_ID}`} className={`mt-6 ${secondaryButton}`}>
        Write the first review
      </a>
    </div>
  );
}

/** One approved review, as plain text: React escapes it, and line breaks are kept with CSS. */
function ReviewItem({ review }: { review: ReaderReview }): React.JSX.Element {
  return (
    <article>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Stars value={review.rating} />
        <time dateTime={review.createdAt} className="text-sm text-steel">
          {formatLongDate(review.createdAt)}
        </time>
      </div>
      {review.title ? (
        <h4 className="mt-3 font-condensed text-2xl leading-tight font-bold tracking-tight text-balance break-words">
          {review.title}
        </h4>
      ) : null}
      <p className="mt-2 max-w-[68ch] text-[1.0625rem] leading-relaxed break-words whitespace-pre-line text-pretty">
        {review.body}
      </p>
      <p className="mt-4 flex items-center gap-3 text-sm font-semibold">
        <span
          aria-hidden="true"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-glass font-condensed text-base font-extrabold"
        >
          {nameInitial(review.name)}
        </span>
        <span className="min-w-0 break-words">
          <span className="sr-only">Review by </span>
          {review.name}
        </span>
      </p>
    </article>
  );
}

/**
 * Reader ratings, approved reviews and the review form (ADR-020). Server
 * component; only the form is client-side.
 *
 * Everything shown comes from approved reviews (src/lib/phones/data.ts), the
 * same figures as the Product's aggregateRating, so the structured data
 * always describes what is on the page. The section brings its own top rule
 * and spacing; place it inside the page's content container.
 */
export default function ReaderReviews({ phoneId, phoneName, data }: ReaderReviewsProps): React.JSX.Element {
  const { stats, latest } = data;
  const showing = latest.length;

  return (
    <section
      id="reader-reviews"
      aria-labelledby="reader-reviews-heading"
      className="scroll-mt-12 border-t border-hairline py-10 md:py-14"
    >
      <div className="max-w-3xl">
        <h2
          id="reader-reviews-heading"
          className="font-condensed text-4xl leading-[1.02] font-extrabold tracking-tight text-balance"
        >
          Reader reviews of {phoneName}
        </h2>
        <p className="mt-3 text-lg text-pretty text-steel">
          Ratings and reviews from our readers. A moderator reads every review before it appears.
        </p>
      </div>

      <div className="mt-8 grid gap-10 md:mt-10 lg:grid-cols-12 lg:gap-16">
        <div className="lg:col-span-4">
          <div className="lg:sticky lg:top-36">
            {stats.count > 0 ? <Summary stats={stats} /> : <EmptyState phoneName={phoneName} />}
          </div>
        </div>

        <div className="min-w-0 lg:col-span-8">
          {showing > 0 ? (
            <div className="mb-12">
              <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h3 className="font-condensed text-3xl font-extrabold tracking-tight">Latest reviews</h3>
                {stats.count > showing ? (
                  <p className="text-sm text-steel tabular-nums">
                    Showing the {showing} newest of {grouped.format(stats.count)} reviews
                  </p>
                ) : null}
              </div>
              <ul className="mt-4 divide-y divide-hairline border-y border-hairline">
                {latest.map((review) => (
                  <li key={review.id} className="py-6">
                    <ReviewItem review={review} />
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          <h3 id={WRITE_ID} className="scroll-mt-12 font-condensed text-3xl font-extrabold tracking-tight">
            Write a review
          </h3>
          <p className="mt-2 max-w-2xl text-pretty text-steel">
            Owned or used the {phoneName}? Your rating and review help other readers choose.
          </p>
          <ReviewForm phoneId={phoneId} phoneName={phoneName} labelledBy={WRITE_ID} />
        </div>
      </div>
    </section>
  );
}

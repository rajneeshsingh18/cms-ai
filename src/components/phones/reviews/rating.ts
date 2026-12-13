import type { ReaderReviewStats } from '@/lib/phones/types';

/**
 * Pure helpers for showing reader ratings (ADR-020). Dependency-free, so the
 * client form can import the rating words without pulling in the phone
 * formatters. Unit tested in tests/unit/phones-reviews.test.ts.
 */

export const MAX_RATING = 5;

/** Star levels, highest first: the order of the distribution list. */
export const STAR_LEVELS = [5, 4, 3, 2, 1] as const;
export type StarLevel = (typeof STAR_LEVELS)[number];

/** Words shown beside the rating input, index 0 = 1 star. */
export const RATING_WORDS = ['Poor', 'Fair', 'Good', 'Very good', 'Excellent'] as const;

const grouped = new Intl.NumberFormat('en-IN');

/** "1 rating", "12 ratings", "1,250 ratings" (en-IN grouping, like the rest of the page). */
export function ratingCountLabel(count: number): string {
  return `${grouped.format(count)} ${count === 1 ? 'rating' : 'ratings'}`;
}

/** Text equivalent of a star row: "Rated 4 out of 5 stars", "Rated 4.2 out of 5 stars". */
export function ratingLabel(value: number): string {
  const shown = Number.isInteger(value) ? String(value) : value.toFixed(1);
  return `Rated ${shown} out of ${MAX_RATING} stars`;
}

/** How much of a five-star row is filled, in percent with one decimal: 4.2 → 84. Clamped to 0–100. */
export function starFillPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  const clamped = Math.min(MAX_RATING, Math.max(0, value));
  return Math.round((clamped / MAX_RATING) * 1000) / 10;
}

export interface DistributionRow {
  stars: StarLevel;
  count: number;
  /** Share of all ratings, 0–1 (three decimals), for the bar's scaleX. 0 when there are no ratings. */
  share: number;
}

/** One row per star level, 5 stars first, from the approved-review distribution (index 0 = 1 star). */
export function ratingDistribution(stats: Pick<ReaderReviewStats, 'distribution'>): DistributionRow[] {
  const counts = STAR_LEVELS.map((stars) => Math.max(0, stats.distribution[stars - 1] ?? 0));
  const total = counts.reduce((sum, n) => sum + n, 0);
  return STAR_LEVELS.map((stars, index) => {
    const count = counts[index] ?? 0;
    return { stars, count, share: total > 0 ? Math.round((count / total) * 1000) / 1000 : 0 };
  });
}

const graphemes =
  typeof Intl !== 'undefined' && 'Segmenter' in Intl ? new Intl.Segmenter('en', { granularity: 'grapheme' }) : null;

/**
 * The first character of a reviewer's name for the avatar, as a whole
 * grapheme so accents, conjuncts and emoji are not cut in half. "?" when the
 * name is blank.
 */
export function nameInitial(name: string): string {
  const trimmed = name.trim();
  if (graphemes) {
    for (const { segment } of graphemes.segment(trimmed)) return segment.toLocaleUpperCase('en-IN');
  }
  return (Array.from(trimmed)[0] ?? '?').toLocaleUpperCase('en-IN');
}

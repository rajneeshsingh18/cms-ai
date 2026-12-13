import { slugify, truncate } from '../content';
import type { ReaderReviewStats, StoreLink, Variant } from './types';

/**
 * Pure formatting and derivation shared by every device kind (ADR-021):
 * names and slugs, Indian number and price formatting, dates, scores, the
 * "from" price, reader-rating statistics and the spec-table builder. Each kind
 * (src/lib/phones/format.ts, src/lib/laptops/format.ts) composes these into
 * its own key line, tiles, table, title, description and quick answers.
 *
 * Safe for server and client code. Numbers are formatted for India (en-IN
 * digit grouping, ₹), dates in the site's en-US style, all in UTC so server
 * and browser output match.
 */

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 });
const grouped = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 1 });
const measured = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });
const monthYear = new Intl.DateTimeFormat('en-US', { month: 'short', year: 'numeric', timeZone: 'UTC' });
const longDate = new Intl.DateTimeFormat('en-US', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' });

/** Neutral body colour for devices with no colours entered. */
export const DEFAULT_BODY_HEX = '#3a3f46';

/** "Samsung" + "Galaxy S23" → "Samsung Galaxy S23"; never repeats the brand ("Google" + "Google Pixel 9"). */
export function deviceName(brand: string, model: string): string {
  const b = brand.trim();
  const m = model.trim();
  if (!b) return m;
  return m.toLowerCase().startsWith(`${b.toLowerCase()} `) || m.toLowerCase() === b.toLowerCase() ? m : `${b} ${m}`;
}

export function deviceSlug(brand: string, model: string): string {
  return slugify(deviceName(brand, model), 80);
}

export function toBrandSlug(brand: string): string {
  return slugify(brand, 40);
}

/** ₹1,24,999 */
export function formatInr(amount: number): string {
  return inr.format(amount);
}

/** Indian digit grouping, at most one decimal: 5000 → "5,000". */
export function formatNumber(value: number): string {
  return grouped.format(value);
}

/**
 * Exact measurements (screen size in inches, dimensions in mm), at most two decimals:
 * 6.81 → "6.81", 7.85 → "7.85", 6.8 → "6.8". formatNumber() would round these to one decimal.
 */
export function formatMeasure(value: number): string {
  return measured.format(value);
}

/** 1024 → "1 TB", 256 → "256 GB". */
export function formatStorage(gb: number): string {
  return gb >= 1024 ? `${formatNumber(gb / 1024)} TB` : `${formatNumber(gb)} GB`;
}

/** "12 GB + 256 GB" */
export function variantLabel(variant: Variant): string {
  return `${formatNumber(variant.ramGb)} GB + ${formatStorage(variant.storageGb)}`;
}

/** Lowest and highest launch price across variants, or null when none has a price. */
export function priceRange(variants: readonly Variant[]): { min: number; max: number } | null {
  const prices = variants.map((v) => v.price).filter((p): p is number => typeof p === 'number' && p > 0);
  if (prices.length === 0) return null;
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

/** "Dec 2026" */
export function formatMonthYear(iso: string): string {
  return monthYear.format(new Date(iso));
}

/** "December 10, 2026" */
export function formatLongDate(iso: string): string {
  return longDate.format(new Date(iso));
}

/**
 * True when a device's launch date is still ahead of `now` (ms since the
 * epoch): an announced device, never described as launched. Callers pass the
 * clock in, so one page reads it once and every part of it agrees.
 */
export function isUpcoming(launchDate: string | null, now: number): boolean {
  return launchDate !== null && Date.parse(launchDate) > now;
}

/** "Launched" for a launch date in the past, "Launching" for an announced one. */
export function launchVerb(launchDate: string, now: number): 'Launched' | 'Launching' {
  return isUpcoming(launchDate, now) ? 'Launching' : 'Launched';
}

/** An IP code (IEC 60529) and what it rates. */
export interface IpRating {
  /** The code alone, upper case: "IP68", "IPX8", "IP69K". */
  code: string;
  /** First digit 5 (dust protected) or 6 (dust tight). 0–4 only keep out larger solids; X was not tested. */
  dust: boolean;
  /** Second digit 1–9: some protection against water. 0 is none; X was not tested. */
  water: boolean;
}

const IP_CODE = /^IP[\s-]*([0-6X])([0-9X])(K?)(?!\d)/i;

/**
 * Reads the IP code the admin's text starts with: "IP68" rates dust and
 * water, "IPX8" and "IP48" only water, "IP5X" only dust; "ip-68" and "IP68
 * (1.5 m)" read as IP68. Null for text that does not start with a code ("Not
 * rated"): the page then claims nothing about dust or water.
 */
export function ipRating(text: string | undefined): IpRating | null {
  const match = IP_CODE.exec((text ?? '').trim());
  if (!match) return null;
  const [, solids = '', liquids = '', suffix = ''] = match;
  return {
    code: `IP${solids}${liquids}${suffix}`.toUpperCase(),
    dust: solids === '5' || solids === '6',
    water: /^[1-9]$/.test(liquids),
  };
}

/** What a code rates, in words: "dust and water resistance"; null when it rates neither. */
export function ipWords(rating: IpRating): string | null {
  if (rating.dust && rating.water) return 'dust and water resistance';
  if (rating.water) return 'water resistance';
  return rating.dust ? 'dust resistance' : null;
}

/** Pixel density from a diagonal and a resolution such as "3088 × 1440" or "1440x3088". */
export function pixelDensity(sizeInches: number | undefined, resolution: string | undefined): number | null {
  if (!sizeInches || !resolution) return null;
  const match = /(\d{3,5})\s*[×x*]\s*(\d{3,5})/i.exec(resolution);
  if (!match) return null;
  const [w, h] = [Number(match[1]), Number(match[2])];
  return Math.round(Math.sqrt(w * w + h * h) / sizeInches);
}

/** Word for the editor's score, shown next to the number. */
export function scoreLabel(score: number): string {
  if (score >= 9) return 'Outstanding';
  if (score >= 8) return 'Excellent';
  if (score >= 7) return 'Very good';
  if (score >= 6) return 'Good';
  if (score >= 5) return 'Average';
  return 'Below average';
}

/** "8.7" — always one decimal so the score never changes width. */
export function formatScore(score: number): string {
  return score.toFixed(1);
}

export interface SubScoreEntry<Key extends string = string> {
  key: Key;
  label: string;
  value: number;
}

/** The filled sub-scores in the kind's order, with their labels. */
export function subScoreEntries<Key extends string>(
  keys: readonly Key[],
  labels: Record<Key, string>,
  subScores: Partial<Record<Key, number>>,
): SubScoreEntry<Key>[] {
  return keys.flatMap((key) => {
    const value = subScores[key];
    return typeof value === 'number' ? [{ key, label: labels[key], value }] : [];
  });
}

/**
 * The "from ₹…" price: the lowest launch price across variants, else the
 * lowest retailer price, else null. Stored denormalised as Phone.priceFrom.
 */
export function lowestPrice(variants: readonly Variant[], stores: readonly StoreLink[]): number | null {
  const fromVariants = priceRange(variants);
  if (fromVariants) return fromVariants.min;
  const storePrices = stores.map((s) => s.price).filter((p): p is number => typeof p === 'number' && p > 0);
  return storePrices.length > 0 ? Math.min(...storePrices) : null;
}

/** Count, mean (one decimal) and per-star distribution from approved ratings grouped by star. */
export function readerReviewStats(groups: readonly { rating: number; count: number }[]): ReaderReviewStats {
  const distribution: ReaderReviewStats['distribution'] = [0, 0, 0, 0, 0];
  let count = 0;
  let total = 0;
  for (const { rating, count: n } of groups) {
    if (!Number.isInteger(rating) || rating < 1 || rating > 5 || n <= 0) continue;
    distribution[rating - 1] += n;
    count += n;
    total += rating * n;
  }
  return { count, average: count === 0 ? 0 : Math.round((total / count) * 10) / 10, distribution };
}

/** "a, b and c" */
export function joinWords(items: readonly string[]): string {
  return items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;
}

export const capitalise = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

/** "Yes" / "No", or null when the admin did not say. */
export const yesNo = (value: boolean | undefined): string | null => (value === undefined ? null : value ? 'Yes' : 'No');

/** "5,000 mAh", or null when unset. */
export const withUnit = (value: number | undefined, unit: string): string | null =>
  value === undefined ? null : `${formatNumber(value)} ${unit}`;

export interface SpecRow {
  label: string;
  value: string;
}

export interface SpecTableGroup<Id extends string = string> {
  id: Id;
  label: string;
  rows: SpecRow[];
}

export interface SpecTableBuilder<Id extends string> {
  /** Adds a row to a group; blank, null and undefined values are skipped. */
  add: (group: Id, label: string, value: string | null | undefined) => void;
  /** The groups that received rows, in the kind's display order. */
  groups: () => SpecTableGroup<Id>[];
}

/** Collects rows per spec group and returns only the groups with content, in order. */
export function specTable<Id extends string>(order: readonly Id[], labels: Record<Id, string>): SpecTableBuilder<Id> {
  const rows = new Map<Id, SpecRow[]>(order.map((id) => [id, []]));
  return {
    add: (group, label, value) => {
      if (value !== null && value !== undefined && String(value).trim() !== '') {
        rows.get(group)?.push({ label, value });
      }
    },
    groups: () =>
      order
        .filter((id) => (rows.get(id)?.length ?? 0) > 0)
        .map((id) => ({ id, label: labels[id], rows: rows.get(id) as SpecRow[] })),
  };
}

export interface KeySpec<Id extends string = string> {
  id: Id;
  label: string;
  /** The big value: '6.8"', '200 MP', '5,000 mAh'. */
  value: string;
  /** Supporting line, may be empty. */
  detail: string;
}

export interface QuickAnswer {
  question: string;
  answer: string;
}

export interface TitleInput {
  name: string;
  priceFrom: number | null;
  priceUpdatedAt: string | null;
  metaTitle?: string | null;
}

/**
 * <title> without the site name (the layout template adds it). Includes the
 * month only when prices were actually checked that month, and the page shows
 * the same date (PricesSection, whenever it is set), so the title never claims
 * freshness the page does not have.
 */
export function deviceTitle({ name, priceFrom, priceUpdatedAt, metaTitle }: TitleInput): string {
  const custom = metaTitle?.trim();
  if (custom) return custom;
  if (priceFrom) {
    const when = priceUpdatedAt ? ` (${formatMonthYear(priceUpdatedAt)})` : '';
    return `${name} Price in India${when}, Specs & Review`;
  }
  return `${name} Specs & Review`;
}

export interface DescriptionInput {
  name: string;
  /** The kind's key line, e.g. '6.8" display · Snapdragon 8 Gen 2 · 5,000 mAh'; may be empty. */
  keyLine: string;
  priceFrom: number | null;
  score: number | null;
  metaDescription?: string | null;
}

/** Meta description generated from the spec sheet unless the admin wrote one. */
export function deviceDescription({ name, keyLine, priceFrom, score, metaDescription }: DescriptionInput): string {
  const custom = metaDescription?.trim();
  if (custom) return truncate(custom, 300);
  const sentences: string[] = [];
  sentences.push(
    priceFrom ? `${name} price in India starts at ${formatInr(priceFrom)}.` : `${name} full specifications.`,
  );
  if (keyLine) sentences.push(`${keyLine.replace(/ · /g, ', ')}.`);
  if (score !== null) sentences.push(`Our verdict: ${formatScore(score)}/10.`);
  return truncate(sentences.join(' '), 160);
}

/** The price answer every kind's quick answers open with; null without any price. */
export function priceAnswer(
  name: string,
  variants: readonly Variant[],
  priceFrom: number | null,
  launched: boolean,
  label: (variant: Variant) => string,
): QuickAnswer | null {
  const priced = variants.filter((v) => typeof v.price === 'number' && v.price > 0);
  if (priced.length > 0) {
    const sorted = [...priced].sort((a, b) => (a.price as number) - (b.price as number));
    const first = sorted[0] as Variant;
    const last = sorted[sorted.length - 1] as Variant;
    const lowest = formatInr(first.price as number);
    const range =
      sorted.length > 1 && last.price !== first.price
        ? ` The ${label(last)} model costs ${formatInr(last.price as number)}.`
        : '';
    return {
      question: `What is the price of the ${name} in India?`,
      answer: launched
        ? `The ${name} launched in India at ${lowest} for the ${label(first)} model.${range}`
        : `The ${name} is priced at ${lowest} in India for the ${label(first)} model.${range}`,
    };
  }
  if (priceFrom) {
    return {
      question: `What is the price of the ${name} in India?`,
      answer: `The ${name} is listed from ${formatInr(priceFrom)} in India.`,
    };
  }
  return null;
}

/** The launch-date answer: "When will it launch?" for an announced device, "When was it launched?" otherwise. */
export function launchAnswer(name: string, launchDate: string | null, upcoming: boolean): QuickAnswer | null {
  if (!launchDate) return null;
  return upcoming
    ? { question: `When will the ${name} launch?`, answer: `It is set to launch on ${formatLongDate(launchDate)}.` }
    : { question: `When was the ${name} launched?`, answer: `It launched on ${formatLongDate(launchDate)}.` };
}

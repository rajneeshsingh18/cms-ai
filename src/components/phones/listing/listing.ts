import { formatInr } from '@/lib/phones/format';
import { brandPath, phonePath, type Crumb } from '@/lib/phones/seo';
import type { BrandWithCount, PhoneSummary } from '@/lib/phones/types';

/**
 * Pure helpers for the phone listings (/phones, /phones/page/N and the brand
 * hubs): URLs, breadcrumbs, structured-data items and copy. Every sentence is
 * built from counts and prices that are on the page, so the text can never
 * claim more than the data shows. Unit tested in tests/unit/phones-listing.test.ts.
 */

/** The H1 and <title> of /phones. */
export const PHONES_TITLE = 'Mobile phones: specs, prices and reviews';

/** Page 1 lives at /phones only; /phones/page/1 redirects there. */
export function phonesPageHref(page: number): string {
  return page <= 1 ? '/phones' : `/phones/page/${page}`;
}

/** 1-based position of the first phone on `page`, for ItemList positions. */
export function firstPosition(page: number, perPage: number): number {
  return (Math.max(1, page) - 1) * perPage + 1;
}

/** Home › Phones, then › Page N on archive pages. */
export function phonesCrumbs(page = 1): Crumb[] {
  const crumbs: Crumb[] = [
    { name: 'Home', path: '/' },
    { name: 'Phones', path: '/phones' },
  ];
  return page > 1 ? [...crumbs, { name: `Page ${page}`, path: phonesPageHref(page) }] : crumbs;
}

/** Home › Phones › Brand. */
export function brandCrumbs(brand: string, brandSlug: string): Crumb[] {
  return [
    { name: 'Home', path: '/' },
    { name: 'Phones', path: '/phones' },
    { name: brand, path: brandPath(brandSlug) },
  ];
}

/** The phones a page shows, as ItemList entries. */
export function phoneListItems(phones: readonly Pick<PhoneSummary, 'name' | 'slug'>[]): Crumb[] {
  return phones.map((phone) => ({ name: phone.name, path: phonePath(phone.slug) }));
}

const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

/** "Samsung", "Samsung and Google", "Samsung, Google and OnePlus", "Samsung, Google, OnePlus and 2 more brands". */
export function brandList(brands: readonly Pick<BrandWithCount, 'brand'>[], shown = 3): string {
  const names = brands.map((b) => b.brand);
  if (names.length <= 1) return names[0] ?? '';
  if (names.length <= shown) return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`;
  return `${names.slice(0, shown).join(', ')} and ${plural(names.length - shown, 'more brand', 'more brands')}`;
}

/** The visible intro under the H1 of /phones. */
export const PHONES_INTRO =
  'Full specifications and prices in India, newest launch first, with our score for every phone we have reviewed.';

/** Meta description of /phones. */
export function phonesDescription(total: number, brands: readonly Pick<BrandWithCount, 'brand'>[]): string {
  if (total === 0) return 'Phone specifications, prices in India and reviews. The first phones are on their way.';
  return `Specifications and prices in India for ${plural(total, 'phone', 'phones')} from ${brandList(brands)}, newest launch first, with our scores where we have reviewed them.`;
}

/** "Phones 13–24 of 30, newest launch first." for /phones/page/N. */
export function phonesPageSummary(page: number, perPage: number, total: number): string {
  const start = firstPosition(page, perPage);
  const end = Math.min(total, start + perPage - 1);
  return start >= end
    ? `Phone ${start} of ${total}, newest launch first.`
    : `Phones ${start}–${end} of ${total}, newest launch first.`;
}

/** The lowest "from" price among phones, or null when none has one. */
export function lowestPriceFrom(phones: readonly Pick<PhoneSummary, 'priceFrom'>[]): number | null {
  const prices = phones.map((p) => p.priceFrom).filter((p): p is number => typeof p === 'number' && p > 0);
  return prices.length > 0 ? Math.min(...prices) : null;
}

/** The brand hub's intro and meta description: how many phones, and the lowest price when one is known. */
export function brandDescription(brand: string, phones: readonly Pick<PhoneSummary, 'priceFrom'>[]): string {
  const lowest = lowestPriceFrom(phones);
  const price = lowest === null ? '' : ` Prices start at ${formatInr(lowest)}.`;
  return `Specifications and prices in India for ${plural(phones.length, `${brand} phone`, `${brand} phones`)}, newest launch first.${price}`;
}

/** <title> of a brand hub (the layout template adds the site name). */
export function brandTitle(brand: string): string {
  return `${brand} phones: specs, prices and reviews`;
}

import { brandList, firstPosition, lowestPriceFrom } from '@/components/phones/listing/listing';
import { deviceBrandPath, devicePageHref, devicePath } from '@/lib/devices/kinds';
import type { Crumb } from '@/lib/devices/seo';
import { formatInr } from '@/lib/laptops/format';
import type { BrandWithCount, LaptopSummary } from '@/lib/laptops/types';

/**
 * Pure helpers for the laptop listings (/laptops, /laptops/page/N and the
 * brand hubs): URLs, breadcrumbs, structured-data items and copy. Every
 * sentence is built from counts and prices that are on the page, so the text
 * can never claim more than the data shows (ADR-021). Unit tested in
 * tests/unit/laptops-listing.test.ts.
 */

export { brandList, firstPosition, lowestPriceFrom };

/** The H1 and <title> of /laptops. */
export const LAPTOPS_TITLE = 'Laptops: specs, prices and reviews';

/** Page 1 lives at /laptops only; /laptops/page/1 redirects there. */
export function laptopsPageHref(page: number): string {
  return devicePageHref('LAPTOP', page);
}

/** Home › Laptops, then › Page N on archive pages. */
export function laptopsCrumbs(page = 1): Crumb[] {
  const crumbs: Crumb[] = [
    { name: 'Home', path: '/' },
    { name: 'Laptops', path: '/laptops' },
  ];
  return page > 1 ? [...crumbs, { name: `Page ${page}`, path: laptopsPageHref(page) }] : crumbs;
}

/** Home › Laptops › Brand. */
export function laptopBrandCrumbs(brand: string, brandSlug: string): Crumb[] {
  return [
    { name: 'Home', path: '/' },
    { name: 'Laptops', path: '/laptops' },
    { name: brand, path: deviceBrandPath('LAPTOP', brandSlug) },
  ];
}

/** The laptops a page shows, as ItemList entries. */
export function laptopListItems(laptops: readonly Pick<LaptopSummary, 'name' | 'slug'>[]): Crumb[] {
  return laptops.map((laptop) => ({ name: laptop.name, path: devicePath('LAPTOP', laptop.slug) }));
}

const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

/** The visible intro under the H1 of /laptops. */
export const LAPTOPS_INTRO =
  'Full specifications and prices in India, newest launch first, with our score for every laptop we have reviewed.';

/** Meta description of /laptops. */
export function laptopsDescription(total: number, brands: readonly Pick<BrandWithCount, 'brand'>[]): string {
  if (total === 0) return 'Laptop specifications, prices in India and reviews. The first laptops are on their way.';
  return `Specifications and prices in India for ${plural(total, 'laptop', 'laptops')} from ${brandList(brands)}, newest launch first, with our scores where we have reviewed them.`;
}

/** "Laptops 13–24 of 30, newest launch first." for /laptops/page/N. */
export function laptopsPageSummary(page: number, perPage: number, total: number): string {
  const start = firstPosition(page, perPage);
  const end = Math.min(total, start + perPage - 1);
  return start >= end
    ? `Laptop ${start} of ${total}, newest launch first.`
    : `Laptops ${start}–${end} of ${total}, newest launch first.`;
}

/** The brand hub's intro and meta description: how many laptops, and the lowest price when one is known. */
export function laptopBrandDescription(brand: string, laptops: readonly Pick<LaptopSummary, 'priceFrom'>[]): string {
  const lowest = lowestPriceFrom(laptops);
  const price = lowest === null ? '' : ` Prices start at ${formatInr(lowest)}.`;
  return `Specifications and prices in India for ${plural(laptops.length, `${brand} laptop`, `${brand} laptops`)}, newest launch first.${price}`;
}

/** <title> of a brand hub (the layout template adds the site name). */
export function laptopBrandTitle(brand: string): string {
  return `${brand} laptops: specs, prices and reviews`;
}

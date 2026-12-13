import type { Metadata } from 'next';
import { deviceBrandPath, devicePath } from '../devices/kinds';
import {
  deviceBreadcrumbs,
  deviceJsonLd,
  deviceMetadata,
  deviceProductJsonLd,
  type Crumb,
  type MetadataOptions,
} from '../devices/seo';
import { laptopDescription, laptopTitle } from './format';
import type { LaptopDetail } from './types';

/**
 * Search and social metadata for laptop pages (ADR-019 rules, ADR-021): the
 * shared builders in src/lib/devices/seo.ts bound to laptops.
 */

export { productImageUrls, socialImageUrl, storeOffers, type Crumb } from '../devices/seo';

export function laptopPath(slug: string): string {
  return devicePath('LAPTOP', slug);
}

export function laptopBrandPath(brandSlug: string): string {
  return deviceBrandPath('LAPTOP', brandSlug);
}

/** Home › Laptops › Brand › Model. The visible breadcrumb and the BreadcrumbList use the same list. */
export function laptopBreadcrumbs(laptop: Pick<LaptopDetail, 'brand' | 'brandSlug' | 'model' | 'slug'>): Crumb[] {
  return deviceBreadcrumbs('LAPTOP', laptop);
}

/** The Product's description: the verdict when there is one, else the generated meta description. */
function productDescription(laptop: LaptopDetail): string {
  return laptop.verdict?.trim() || laptopDescription(laptop);
}

/** schema.org Product for one laptop, with the editor's review and reader ratings when present. */
export function laptopProductJsonLd(laptop: LaptopDetail): Record<string, unknown> {
  return deviceProductJsonLd('LAPTOP', laptop, productDescription(laptop));
}

/** [Product, BreadcrumbList]; the Product only when it has a review, aggregateRating or offers. */
export function laptopJsonLd(laptop: LaptopDetail): Record<string, unknown>[] {
  return deviceJsonLd('LAPTOP', laptop, productDescription(laptop));
}

/** Page metadata (see deviceMetadata for the openGraph and robots rules). */
export function laptopMetadata(laptop: LaptopDetail, options: MetadataOptions = {}): Metadata {
  return deviceMetadata(
    'LAPTOP',
    { ...laptop, title: laptopTitle(laptop), description: laptopDescription(laptop) },
    options,
  );
}

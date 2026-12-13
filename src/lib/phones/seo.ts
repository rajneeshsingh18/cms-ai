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
import { phoneDescription, phoneTitle } from './format';
import type { PhoneDetail } from './types';

/**
 * Search and social metadata for phone pages (ADR-019). The rules and the
 * builders are shared with every device kind in src/lib/devices/seo.ts
 * (ADR-021); this module binds them to phones and keeps its original exports.
 */

export { productImageUrls, socialImageUrl, storeOffers, type Crumb } from '../devices/seo';

export function phonePath(slug: string): string {
  return devicePath('PHONE', slug);
}

export function brandPath(brandSlug: string): string {
  return deviceBrandPath('PHONE', brandSlug);
}

/** Home › Phones › Brand › Model. The visible breadcrumb and the BreadcrumbList use the same list. */
export function phoneBreadcrumbs(phone: Pick<PhoneDetail, 'brand' | 'brandSlug' | 'model' | 'slug'>): Crumb[] {
  return deviceBreadcrumbs('PHONE', phone);
}

/** The Product's description: the verdict when there is one, else the generated meta description. */
function productDescription(phone: PhoneDetail): string {
  return phone.verdict?.trim() || phoneDescription(phone);
}

/** schema.org Product for one phone, with the editor's review and reader ratings when present. */
export function phoneProductJsonLd(phone: PhoneDetail): Record<string, unknown> {
  return deviceProductJsonLd('PHONE', phone, productDescription(phone));
}

/**
 * [Product, BreadcrumbList] for one <JsonLd data={…} /> array. The Product only
 * when it has a review, aggregateRating or offers; the BreadcrumbList always.
 */
export function phoneJsonLd(phone: PhoneDetail): Record<string, unknown>[] {
  return deviceJsonLd('PHONE', phone, productDescription(phone));
}

/** Page metadata (see deviceMetadata for the openGraph and robots rules). */
export function phoneMetadata(phone: PhoneDetail, options: MetadataOptions = {}): Metadata {
  return deviceMetadata('PHONE', { ...phone, title: phoneTitle(phone), description: phoneDescription(phone) }, options);
}

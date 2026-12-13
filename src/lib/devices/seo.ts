import type { Metadata } from 'next';
import { isCloudinaryUrl } from '../image-loader';
import { breadcrumbJsonLd } from '../seo';
import { absoluteUrl, siteConfig } from '../site';
import { DEVICE_KIND_INFO, deviceBrandPath, devicePath, type DeviceKind } from './kinds';
import type { ReviewableDevice, StoreLink } from './types';

/**
 * Search and social metadata shared by every device kind (ADR-019, ADR-021).
 * Pure functions, unit tested against Google's documented rules:
 *
 * - Product snippet: name + review / aggregateRating / offers. A device with
 *   none of the three gets no Product node, only its BreadcrumbList: Google
 *   reports such a Product as an invalid item.
 * - The editor's review nests in Product.review with bestRating 10. Pros and
 *   cons go in review.positiveNotes / negativeNotes, only when there are at
 *   least two statements in total (Google's minimum) and they are on the page.
 * - aggregateRating comes only from approved on-site reader reviews, and only
 *   when there is at least one; the editor's score is never mixed in.
 * - Launch prices per variant are NOT offers ("Don't use AggregateOffer to
 *   describe a set of product variants"); only retailer prices shown on the
 *   page become an AggregateOffer.
 * - No FAQPage: Google stopped showing FAQ rich results in May 2026.
 */

export interface Crumb {
  name: string;
  path: string;
}

/** Home › Phones › Brand › Model. The visible breadcrumb and the BreadcrumbList use the same list. */
export function deviceBreadcrumbs(
  kind: DeviceKind,
  device: { brand: string; brandSlug: string; model: string; slug: string },
): Crumb[] {
  const { label, basePath } = DEVICE_KIND_INFO[kind];
  return [
    { name: 'Home', path: '/' },
    { name: label, path: basePath },
    { name: device.brand, path: deviceBrandPath(kind, device.brandSlug) },
    { name: device.model, path: devicePath(kind, device.slug) },
  ];
}

const CLOUDINARY_UPLOAD = /^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/;

/**
 * Product images in the three aspect ratios Google's examples use (1:1, 4:3,
 * 16:9), padded on white so a cut-out photo is never cropped. Non-Cloudinary
 * URLs are passed through unchanged.
 */
export function productImageUrls(imageUrl: string | null): string[] {
  if (!imageUrl) return [];
  const match = isCloudinaryUrl(imageUrl) ? CLOUDINARY_UPLOAD.exec(imageUrl) : null;
  if (!match) return [imageUrl];
  const [, base, rest] = match;
  return [
    [1200, 1200],
    [1200, 900],
    [1200, 675],
  ].map(([w, h]) => `${base}c_pad,b_white,w_${w},h_${h},f_jpg,q_auto/${rest}`);
}

/** The photo framed for a 1200×630 link preview, or null when there is no Cloudinary photo. */
export function socialImageUrl(imageUrl: string | null): string | null {
  if (!imageUrl) return null;
  const match = isCloudinaryUrl(imageUrl) ? CLOUDINARY_UPLOAD.exec(imageUrl) : null;
  return match ? `${match[1]}c_pad,b_white,w_1200,h_630,f_jpg,q_auto/${match[2]}` : imageUrl;
}

function itemList(items: readonly string[]): Record<string, unknown> {
  return {
    '@type': 'ItemList',
    itemListElement: items.map((name, index) => ({ '@type': 'ListItem', position: index + 1, name })),
  };
}

/** Retailer prices shown on the page, as one AggregateOffer in INR; null when no store lists a price. */
export function storeOffers(stores: readonly StoreLink[]): Record<string, unknown> | null {
  const prices = stores.map((s) => s.price).filter((p): p is number => typeof p === 'number' && p > 0);
  if (prices.length === 0) return null;
  return {
    '@type': 'AggregateOffer',
    priceCurrency: 'INR',
    lowPrice: Math.min(...prices),
    highPrice: Math.max(...prices),
    offerCount: prices.length,
  };
}

export interface ProductInput extends ReviewableDevice {
  imageUrl: string | null;
  launchDate: string | null;
}

/** schema.org Product for one device, with the editor's review and reader ratings when present. */
export function deviceProductJsonLd(
  kind: DeviceKind,
  device: ProductInput,
  description: string,
): Record<string, unknown> {
  const url = absoluteUrl(devicePath(kind, device.slug));
  const images = productImageUrls(device.imageUrl);
  const statements = device.pros.length + device.cons.length;

  const review =
    device.score === null
      ? null
      : {
          '@type': 'Review',
          author: device.reviewer
            ? { '@type': 'Person', name: device.reviewer }
            : { '@type': 'Organization', name: siteConfig.name, url: siteConfig.url },
          publisher: { '@type': 'Organization', name: siteConfig.name, url: siteConfig.url },
          datePublished: device.publishedAt ?? device.createdAt,
          dateModified: device.updatedAt,
          reviewRating: { '@type': 'Rating', ratingValue: device.score, bestRating: 10, worstRating: 1 },
          ...(device.verdict ? { reviewBody: device.verdict } : {}),
          ...(statements >= 2 && device.pros.length > 0 ? { positiveNotes: itemList(device.pros) } : {}),
          ...(statements >= 2 && device.cons.length > 0 ? { negativeNotes: itemList(device.cons) } : {}),
        };

  const { stats } = device.readerReviews;
  const aggregateRating =
    stats.count > 0
      ? {
          '@type': 'AggregateRating',
          ratingValue: stats.average,
          bestRating: 5,
          worstRating: 1,
          ratingCount: stats.count,
          reviewCount: stats.count,
        }
      : null;

  const offers = storeOffers(device.stores);

  return {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${url}#product`,
    url,
    name: device.name,
    brand: { '@type': 'Brand', name: device.brand },
    model: device.model,
    description,
    ...(images.length > 0 ? { image: images } : {}),
    ...(device.launchDate ? { releaseDate: device.launchDate.slice(0, 10) } : {}),
    ...(review ? { review } : {}),
    ...(aggregateRating ? { aggregateRating } : {}),
    ...(offers ? { offers } : {}),
  };
}

/**
 * [Product, BreadcrumbList] for one <JsonLd data={…} /> array (the shape the
 * e2e tests read). The Product only when it has a review, aggregateRating or
 * offers, the properties a product snippet needs; the BreadcrumbList always.
 */
export function deviceJsonLd(
  kind: DeviceKind,
  device: ProductInput & { brandSlug: string },
  description: string,
): Record<string, unknown>[] {
  const product = deviceProductJsonLd(kind, device, description);
  const crumbs = breadcrumbJsonLd(deviceBreadcrumbs(kind, device));
  const qualifies = 'review' in product || 'aggregateRating' in product || 'offers' in product;
  return qualifies ? [product, crumbs] : [crumbs];
}

export interface MetadataOptions {
  /** Draft-mode preview: never indexable. */
  draft?: boolean;
}

export interface MetadataInput {
  slug: string;
  name: string;
  noindex: boolean;
  ogImageUrl: string | null;
  title: string;
  description: string;
}

/**
 * Page metadata. The page's `openGraph` replaces the root layout's (Next does
 * not merge them), so site name, locale and type are repeated here. Without a
 * custom share image there is deliberately no `images` key, so the generated
 * opengraph-image.tsx beside the page is used.
 */
export function deviceMetadata(
  kind: DeviceKind,
  { slug, name, noindex, ogImageUrl, title, description }: MetadataInput,
  { draft = false }: MetadataOptions = {},
): Metadata {
  const path = devicePath(kind, slug);
  const customImage = ogImageUrl
    ? { url: ogImageUrl, width: 1200, height: 630, alt: `${name} specifications and review` }
    : null;

  return {
    title,
    description,
    alternates: { canonical: path },
    robots:
      draft || noindex
        ? { index: false, follow: true }
        : { index: true, follow: true, googleBot: { index: true, follow: true, 'max-image-preview': 'large' } },
    openGraph: {
      type: 'website',
      url: path,
      siteName: siteConfig.name,
      locale: siteConfig.locale,
      title,
      description,
      ...(customImage ? { images: [customImage] } : {}),
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      ...(customImage ? { images: [customImage.url] } : {}),
    },
  };
}

import { describe, expect, it } from 'vitest';
import {
  phoneBreadcrumbs,
  phoneJsonLd,
  phoneMetadata,
  phoneProductJsonLd,
  productImageUrls,
  socialImageUrl,
  storeOffers,
} from '@/lib/phones/seo';
import type { PhoneDetail } from '@/lib/phones/types';
import { absoluteUrl } from '@/lib/site';

const PHONE: PhoneDetail = {
  id: 'p1',
  slug: 'samsung-galaxy-s23-ultra',
  brand: 'Samsung',
  brandSlug: 'samsung',
  model: 'Galaxy S23 Ultra',
  name: 'Samsung Galaxy S23 Ultra',
  tagline: null,
  imageUrl: null,
  imageAlt: null,
  palette: 'navy',
  score: 8.8,
  priceFrom: 124999,
  launchDate: '2023-02-01T00:00:00.000Z',
  publishedAt: '2026-11-30T09:00:00.000Z',
  updatedAt: '2026-12-01T09:00:00.000Z',
  keyLine: '6.8" display',
  colorHex: '#2b2b2e',
  rearLensCount: 4,
  headline: null,
  specs: { display: { sizeInches: 6.8 } },
  variants: [{ ramGb: 12, storageGb: 256, price: 124999 }],
  colors: [],
  stores: [],
  priceUpdatedAt: null,
  subScores: {},
  verdict: 'The most complete Android phone of its year.',
  pros: ['10x zoom', 'Bright display'],
  cons: ['Heavy'],
  reviewHtml: '',
  reviewer: null,
  metaTitle: null,
  metaDescription: null,
  ogImageUrl: null,
  noindex: false,
  published: true,
  createdAt: '2026-11-29T09:00:00.000Z',
  readerReviews: { stats: { count: 5, average: 4.4, distribution: [0, 0, 1, 1, 3] }, latest: [] },
};

describe('phoneProductJsonLd', () => {
  it('nests the editor review out of 10 with pros and cons as ItemLists', () => {
    const data = phoneProductJsonLd(PHONE);
    expect(data).toMatchObject({
      '@type': 'Product',
      name: 'Samsung Galaxy S23 Ultra',
      brand: { '@type': 'Brand', name: 'Samsung' },
      releaseDate: '2023-02-01',
      url: absoluteUrl('/phones/samsung-galaxy-s23-ultra'),
      review: {
        '@type': 'Review',
        reviewRating: { ratingValue: 8.8, bestRating: 10, worstRating: 1 },
        positiveNotes: {
          '@type': 'ItemList',
          itemListElement: [{ '@type': 'ListItem', position: 1, name: '10x zoom' }, {}],
        },
        negativeNotes: { itemListElement: [{ position: 1, name: 'Heavy' }] },
      },
    });
  });

  it('takes aggregateRating only from approved reader reviews', () => {
    expect(phoneProductJsonLd(PHONE).aggregateRating).toEqual({
      '@type': 'AggregateRating',
      ratingValue: 4.4,
      bestRating: 5,
      worstRating: 1,
      ratingCount: 5,
      reviewCount: 5,
    });
    const none: PhoneDetail = {
      ...PHONE,
      readerReviews: { stats: { count: 0, average: 0, distribution: [0, 0, 0, 0, 0] }, latest: [] },
    };
    expect(phoneProductJsonLd(none).aggregateRating).toBeUndefined();
  });

  it('never turns launch prices into offers; only retailer prices', () => {
    expect(phoneProductJsonLd(PHONE).offers).toBeUndefined();
    const stores = [
      { store: 'A', url: 'https://a.example', price: 119999 },
      { store: 'B', url: 'https://b.example', price: 121999 },
      { store: 'C', url: 'https://c.example' },
    ];
    expect(phoneProductJsonLd({ ...PHONE, stores }).offers).toEqual({
      '@type': 'AggregateOffer',
      priceCurrency: 'INR',
      lowPrice: 119999,
      highPrice: 121999,
      offerCount: 2,
    });
    expect(storeOffers([{ store: 'C', url: 'https://c.example' }])).toBeNull();
  });

  it('leaves out the review without a score, and the notes below two statements', () => {
    expect(phoneProductJsonLd({ ...PHONE, score: null }).review).toBeUndefined();
    const review = phoneProductJsonLd({ ...PHONE, pros: ['Only one'], cons: [] }).review as Record<string, unknown>;
    expect(review.positiveNotes).toBeUndefined();
    expect(review.negativeNotes).toBeUndefined();
  });

  it('pairs the product with a breadcrumb trail that matches the visible one', () => {
    const [, crumbs] = phoneJsonLd(PHONE) as [unknown, { itemListElement: { name: string; item: string }[] }];
    expect(phoneBreadcrumbs(PHONE).map((c) => c.path)).toEqual([
      '/',
      '/phones',
      '/phones/brand/samsung',
      '/phones/samsung-galaxy-s23-ultra',
    ]);
    expect(crumbs.itemListElement.map((c) => c.name)).toEqual(['Home', 'Phones', 'Samsung', 'Galaxy S23 Ultra']);
    expect(crumbs.itemListElement[3]?.item).toBe(absoluteUrl('/phones/samsung-galaxy-s23-ultra'));
  });
});

describe('phoneJsonLd', () => {
  /** No score, no approved reader reviews and no store prices: a spec-only or upcoming phone. */
  const SPECS_ONLY: PhoneDetail = {
    ...PHONE,
    score: null,
    readerReviews: { stats: { count: 0, average: 0, distribution: [0, 0, 0, 0, 0] }, latest: [] },
    stores: [{ store: 'C', url: 'https://c.example' }],
  };
  const types = (phone: PhoneDetail): unknown[] => phoneJsonLd(phone).map((node) => node['@type']);

  it('leaves out a Product that has no review, aggregateRating or offers, and keeps the breadcrumbs', () => {
    expect(types(SPECS_ONLY)).toEqual(['BreadcrumbList']);
  });

  it('keeps the Product when any one of the three is there', () => {
    expect(types(PHONE)).toEqual(['Product', 'BreadcrumbList']);
    expect(types({ ...SPECS_ONLY, score: 7.5 })).toEqual(['Product', 'BreadcrumbList']);
    expect(types({ ...SPECS_ONLY, readerReviews: PHONE.readerReviews })).toEqual(['Product', 'BreadcrumbList']);
    expect(types({ ...SPECS_ONLY, stores: [{ store: 'A', url: 'https://a.example', price: 119999 }] })).toEqual([
      'Product',
      'BreadcrumbList',
    ]);
  });
});

describe('product images', () => {
  const photo = 'https://res.cloudinary.com/demo/image/upload/v1/phones/s23.png';

  it('pads Cloudinary photos to 1:1, 4:3 and 16:9 and passes other hosts through', () => {
    expect(productImageUrls(photo)).toEqual([
      'https://res.cloudinary.com/demo/image/upload/c_pad,b_white,w_1200,h_1200,f_jpg,q_auto/v1/phones/s23.png',
      'https://res.cloudinary.com/demo/image/upload/c_pad,b_white,w_1200,h_900,f_jpg,q_auto/v1/phones/s23.png',
      'https://res.cloudinary.com/demo/image/upload/c_pad,b_white,w_1200,h_675,f_jpg,q_auto/v1/phones/s23.png',
    ]);
    expect(productImageUrls('https://cdn.example.com/s23.png')).toEqual(['https://cdn.example.com/s23.png']);
    expect(productImageUrls(null)).toEqual([]);
    expect(socialImageUrl(photo)).toContain('w_1200,h_630');
  });
});

describe('phoneMetadata', () => {
  it('is indexable with large image previews and leaves images to the generated OG card', () => {
    const meta = phoneMetadata(PHONE);
    expect(meta.title).toBe('Samsung Galaxy S23 Ultra Price in India, Specs & Review');
    expect(meta.alternates?.canonical).toBe('/phones/samsung-galaxy-s23-ultra');
    expect(meta.robots).toMatchObject({ index: true, googleBot: { 'max-image-preview': 'large' } });
    expect(meta.openGraph).toMatchObject({ siteName: 'My AI Blog', locale: 'en_US', type: 'website' });
    // A colocated opengraph-image.tsx is used only when the page's openGraph has no `images` key at all.
    expect(Object.prototype.hasOwnProperty.call(meta.openGraph, 'images')).toBe(false);
    expect(Object.prototype.hasOwnProperty.call(meta.twitter, 'images')).toBe(false);
  });

  it('uses a custom share image when one is set', () => {
    const meta = phoneMetadata({ ...PHONE, ogImageUrl: 'https://res.cloudinary.com/demo/image/upload/og.jpg' });
    expect(meta.openGraph).toMatchObject({ images: [{ width: 1200, height: 630 }] });
  });

  it('keeps drafts and noindex phones out of search', () => {
    expect(phoneMetadata(PHONE, { draft: true }).robots).toEqual({ index: false, follow: true });
    expect(phoneMetadata({ ...PHONE, noindex: true }).robots).toEqual({ index: false, follow: true });
  });
});

import { describe, expect, it } from 'vitest';
import {
  laptopBrandPath,
  laptopBreadcrumbs,
  laptopJsonLd,
  laptopMetadata,
  laptopPath,
  laptopProductJsonLd,
} from '@/lib/laptops/seo';
import type { LaptopDetail } from '@/lib/laptops/types';
import { absoluteUrl } from '@/lib/site';

export const LAPTOP: LaptopDetail = {
  id: 'l1',
  slug: 'asus-zenbook-14-oled-ux3405',
  brand: 'ASUS',
  brandSlug: 'asus',
  model: 'Zenbook 14 OLED (UX3405)',
  name: 'ASUS Zenbook 14 OLED (UX3405)',
  tagline: null,
  imageUrl: null,
  imageAlt: null,
  palette: 'lilac',
  score: 8.6,
  priceFrom: 129990,
  launchDate: '2024-01-15T00:00:00.000Z',
  publishedAt: '2026-11-30T09:00:00.000Z',
  updatedAt: '2026-12-01T09:00:00.000Z',
  keyLine: 'Core Ultra 7 155H · 14" OLED · 75 Wh · 1.28 kg',
  colorHex: '#2b3a55',
  sizeInches: 14,
  headline: null,
  specs: { display: { sizeInches: 14, type: 'OLED', refreshRate: 120 }, battery: { capacityWh: 75 } },
  variants: [{ processor: 'Core Ultra 7 155H', ramGb: 16, storageGb: 1024, price: 129990 }],
  colors: [],
  stores: [],
  priceUpdatedAt: null,
  subScores: {},
  verdict: 'The best-value premium 14-inch of its year.',
  pros: ['3K 120 Hz OLED display', '75 Wh battery'],
  cons: ['Soldered RAM'],
  reviewHtml: '',
  reviewer: null,
  metaTitle: null,
  metaDescription: null,
  ogImageUrl: null,
  noindex: false,
  published: true,
  createdAt: '2026-11-29T09:00:00.000Z',
  readerReviews: { stats: { count: 2, average: 4.5, distribution: [0, 0, 0, 1, 1] }, latest: [] },
};

describe('laptop paths and breadcrumbs', () => {
  it('lives under /laptops with its brand hub, and the trail matches the visible one', () => {
    expect(laptopPath('dell-xps-13')).toBe('/laptops/dell-xps-13');
    expect(laptopBrandPath('dell')).toBe('/laptops/brand/dell');
    expect(laptopBreadcrumbs(LAPTOP)).toEqual([
      { name: 'Home', path: '/' },
      { name: 'Laptops', path: '/laptops' },
      { name: 'ASUS', path: '/laptops/brand/asus' },
      { name: 'Zenbook 14 OLED (UX3405)', path: '/laptops/asus-zenbook-14-oled-ux3405' },
    ]);
  });
});

describe('laptopProductJsonLd', () => {
  it('follows the phone rules: review out of 10, notes only with two statements, ratings from readers, no launch-price offers', () => {
    const data = laptopProductJsonLd(LAPTOP);
    expect(data).toMatchObject({
      '@type': 'Product',
      '@id': `${absoluteUrl('/laptops/asus-zenbook-14-oled-ux3405')}#product`,
      name: 'ASUS Zenbook 14 OLED (UX3405)',
      brand: { '@type': 'Brand', name: 'ASUS' },
      description: 'The best-value premium 14-inch of its year.',
      releaseDate: '2024-01-15',
      review: {
        reviewRating: { ratingValue: 8.6, bestRating: 10, worstRating: 1 },
        positiveNotes: { itemListElement: [{ position: 1, name: '3K 120 Hz OLED display' }, {}] },
        negativeNotes: { itemListElement: [{ position: 1, name: 'Soldered RAM' }] },
      },
      aggregateRating: { ratingValue: 4.5, bestRating: 5, ratingCount: 2, reviewCount: 2 },
    });
    expect(data.offers).toBeUndefined();
    expect(data.image).toBeUndefined();
  });

  it('turns only retailer prices into an AggregateOffer', () => {
    const stores = [
      { store: 'A', url: 'https://a.example', price: 119990 },
      { store: 'B', url: 'https://b.example' },
    ];
    expect(laptopProductJsonLd({ ...LAPTOP, stores }).offers).toEqual({
      '@type': 'AggregateOffer',
      priceCurrency: 'INR',
      lowPrice: 119990,
      highPrice: 119990,
      offerCount: 1,
    });
  });

  it('falls back to the generated description without a verdict', () => {
    expect(laptopProductJsonLd({ ...LAPTOP, verdict: null }).description).toBe(
      'ASUS Zenbook 14 OLED (UX3405) price in India starts at ₹1,29,990. 14" OLED, 75 Wh. Our verdict: 8.6/10.',
    );
  });
});

describe('laptopJsonLd', () => {
  const specsOnly: LaptopDetail = {
    ...LAPTOP,
    score: null,
    readerReviews: { stats: { count: 0, average: 0, distribution: [0, 0, 0, 0, 0] }, latest: [] },
  };
  const types = (laptop: LaptopDetail): unknown[] => laptopJsonLd(laptop).map((node) => node['@type']);

  it('leaves out a Product with no review, rating or offers and keeps the breadcrumbs', () => {
    expect(types(specsOnly)).toEqual(['BreadcrumbList']);
    expect(types(LAPTOP)).toEqual(['Product', 'BreadcrumbList']);
    expect(types({ ...specsOnly, stores: [{ store: 'A', url: 'https://a.example', price: 1 }] })).toEqual([
      'Product',
      'BreadcrumbList',
    ]);
  });
});

describe('laptopMetadata', () => {
  it('builds the title and description from the laptop, canonical under /laptops, indexable, no images key', () => {
    const meta = laptopMetadata(LAPTOP);
    expect(meta.title).toBe('ASUS Zenbook 14 OLED (UX3405) Price in India, Specs & Review');
    // The key line comes from the specs the fixture holds (screen and battery), not the stored keyLine.
    expect(meta.description).toBe(
      'ASUS Zenbook 14 OLED (UX3405) price in India starts at ₹1,29,990. 14" OLED, 75 Wh. Our verdict: 8.6/10.',
    );
    expect(meta.alternates?.canonical).toBe('/laptops/asus-zenbook-14-oled-ux3405');
    expect(meta.robots).toMatchObject({ index: true, googleBot: { 'max-image-preview': 'large' } });
    expect(meta.openGraph).toMatchObject({
      siteName: 'My AI Blog',
      type: 'website',
      url: '/laptops/asus-zenbook-14-oled-ux3405',
    });
    expect(Object.prototype.hasOwnProperty.call(meta.openGraph, 'images')).toBe(false);
  });

  it('keeps drafts and noindex laptops out of search and uses a custom share image when set', () => {
    expect(laptopMetadata(LAPTOP, { draft: true }).robots).toEqual({ index: false, follow: true });
    expect(laptopMetadata({ ...LAPTOP, noindex: true }).robots).toEqual({ index: false, follow: true });
    expect(laptopMetadata({ ...LAPTOP, ogImageUrl: 'https://img.example/card.jpg' }).openGraph).toMatchObject({
      images: [{ url: 'https://img.example/card.jpg', width: 1200, height: 630 }],
    });
  });
});

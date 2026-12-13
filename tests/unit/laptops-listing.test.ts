import { ImageResponse } from 'next/og';
import { afterEach, describe, expect, it, vi } from 'vitest';
import LaptopOpengraphImage, { alt as shareCardAlt } from '@/app/(public)/laptops/[slug]/opengraph-image';
import {
  LAPTOPS_INTRO,
  LAPTOPS_TITLE,
  laptopBrandCrumbs,
  laptopBrandDescription,
  laptopBrandTitle,
  laptopListItems,
  laptopsCrumbs,
  laptopsDescription,
  laptopsPageHref,
  laptopsPageSummary,
} from '@/components/laptops/listing/listing';
import { laptopShareCard, shareCardElement } from '@/components/laptops/listing/share-card';
import { laptopSitemapEntries } from '@/components/laptops/listing/sitemap';
import { phoneShareCard } from '@/components/phones/listing/share-card';
import { phoneSitemapEntries } from '@/components/phones/listing/sitemap';
import type { DeviceIndexEntry } from '@/lib/devices/data';
import type { LaptopDetail } from '@/lib/laptops/types';
import { getPalette } from '@/lib/phones/palettes';
import { absoluteUrl } from '@/lib/site';

// The share card route reads laptops through these; each test decides what it finds.
const data = vi.hoisted(() => ({
  getLaptopBySlug: vi.fn<(slug: string) => Promise<LaptopDetail | null>>(),
  getPublishedLaptopEntries: vi.fn<() => Promise<DeviceIndexEntry[]>>(),
}));
vi.mock('@/lib/laptops/data', () => data);

/** Checks the PNG signature and returns the image's [width, height]. */
async function pngSize(response: Response): Promise<number[]> {
  expect(response.headers.get('content-type')).toBe('image/png');
  const png = new Uint8Array(await response.arrayBuffer());
  expect([...png.slice(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const header = new DataView(png.buffer, png.byteOffset + 16, 8);
  return [header.getUint32(0), header.getUint32(4)];
}

const LAPTOP: LaptopDetail = {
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
  variants: [{ ramGb: 16, storageGb: 1024, price: 129990 }],
  colors: [],
  stores: [],
  priceUpdatedAt: null,
  subScores: {},
  verdict: null,
  pros: [],
  cons: [],
  reviewHtml: '',
  reviewer: null,
  metaTitle: null,
  metaDescription: null,
  ogImageUrl: null,
  noindex: false,
  published: true,
  createdAt: '2026-11-29T09:00:00.000Z',
  readerReviews: { stats: { count: 0, average: 0, distribution: [0, 0, 0, 0, 0] }, latest: [] },
};

afterEach(() => {
  vi.clearAllMocks();
});

describe('listing URLs and breadcrumbs', () => {
  it('keeps page 1 at /laptops and later pages under /laptops/page', () => {
    expect(laptopsPageHref(1)).toBe('/laptops');
    expect(laptopsPageHref(0)).toBe('/laptops');
    expect(laptopsPageHref(3)).toBe('/laptops/page/3');
  });

  it('builds breadcrumbs for the index, its archive pages and the brand hubs', () => {
    expect(laptopsCrumbs()).toEqual([
      { name: 'Home', path: '/' },
      { name: 'Laptops', path: '/laptops' },
    ]);
    expect(laptopsCrumbs(2)[2]).toEqual({ name: 'Page 2', path: '/laptops/page/2' });
    expect(laptopBrandCrumbs('Dell', 'dell')[2]).toEqual({ name: 'Dell', path: '/laptops/brand/dell' });
    expect(laptopListItems([LAPTOP])).toEqual([
      { name: 'ASUS Zenbook 14 OLED (UX3405)', path: '/laptops/asus-zenbook-14-oled-ux3405' },
    ]);
  });
});

describe('listing copy', () => {
  it('describes the index from its counts and brands', () => {
    expect(LAPTOPS_TITLE).toBe('Laptops: specs, prices and reviews');
    expect(LAPTOPS_INTRO).toContain('newest launch first');
    expect(laptopsDescription(0, [])).toContain('first laptops are on their way');
    expect(laptopsDescription(3, [{ brand: 'Apple' }, { brand: 'Dell' }, { brand: 'ASUS' }])).toBe(
      'Specifications and prices in India for 3 laptops from Apple, Dell and ASUS, newest launch first, with our scores where we have reviewed them.',
    );
    expect(laptopsPageSummary(2, 12, 30)).toBe('Laptops 13–24 of 30, newest launch first.');
    expect(laptopsPageSummary(3, 12, 25)).toBe('Laptop 25 of 25, newest launch first.');
  });

  it('describes a brand hub with its lowest price', () => {
    expect(laptopBrandTitle('Dell')).toBe('Dell laptops: specs, prices and reviews');
    expect(laptopBrandDescription('Dell', [{ priceFrom: 139990 }, { priceFrom: null }])).toBe(
      'Specifications and prices in India for 2 Dell laptops, newest launch first. Prices start at ₹1,39,990.',
    );
    expect(laptopBrandDescription('Dell', [{ priceFrom: null }])).toBe(
      'Specifications and prices in India for 1 Dell laptop, newest launch first.',
    );
  });
});

describe('laptopSitemapEntries', () => {
  const entries: DeviceIndexEntry[] = [
    {
      slug: 'asus-zenbook-14',
      brandSlug: 'asus',
      updatedAt: '2026-12-01T09:00:00.000Z',
      imageUrl: null,
      noindex: false,
    },
    { slug: 'dell-xps-13', brandSlug: 'dell', updatedAt: '2026-11-20T09:00:00.000Z', imageUrl: null, noindex: false },
    { slug: 'hidden', brandSlug: 'dell', updatedAt: '2026-11-25T09:00:00.000Z', imageUrl: null, noindex: true },
  ];

  it('lists /laptops, brand hubs and indexable laptops under their own paths, newest date on the index', () => {
    const urls = laptopSitemapEntries(entries, 12).map((entry) => entry.url);
    expect(urls).toEqual([
      absoluteUrl('/laptops'),
      absoluteUrl('/laptops/brand/asus'),
      absoluteUrl('/laptops/brand/dell'),
      absoluteUrl('/laptops/asus-zenbook-14'),
      absoluteUrl('/laptops/dell-xps-13'),
    ]);
    expect(laptopSitemapEntries(entries, 12)[0]?.lastModified).toEqual(new Date('2026-12-01T09:00:00.000Z'));
    expect(laptopSitemapEntries([], 12)).toEqual([]);
    // The phone entries did not move.
    expect(phoneSitemapEntries(entries, 12)[0]?.url).toBe(absoluteUrl('/phones'));
  });

  it('adds archive pages past the first', () => {
    const many = Array.from({ length: 13 }, (_, i) => ({ ...entries[0]!, slug: `l${i}` }));
    expect(laptopSitemapEntries(many, 12).map((entry) => entry.url)).toContain(absoluteUrl('/laptops/page/2'));
  });
});

describe('laptop share card', () => {
  it('draws a laptop, not a phone, with the laptop headline and no lenses', () => {
    const card = laptopShareCard(LAPTOP);
    expect(card).toMatchObject({
      device: 'laptop',
      eyebrow: 'ASUS',
      title: 'Zenbook 14 OLED (UX3405)',
      band: '120Hz OLED',
      priceFrom: 129990,
      score: 8.6,
      bodyHex: '#2b3a55',
      lensCount: 0,
      colors: getPalette('lilac').light,
    });
    expect(laptopShareCard({ ...LAPTOP, headline: 'Our pick', specs: {} }).band).toBe('Our pick');
    expect(laptopShareCard({ ...LAPTOP, specs: {} }).band).toBe('Full specifications');
    // Phone cards still default to the phone drawing.
    expect(phoneShareCard({ ...LAPTOP, rearLensCount: 3, specs: {} }).device).toBeUndefined();
  });

  it('renders the laptop card as a 1200×630 PNG', async () => {
    const response = new ImageResponse(shareCardElement(laptopShareCard(LAPTOP)), { width: 1200, height: 630 });
    expect(await pngSize(response)).toEqual([1200, 630]);
  }, 30_000);
});

describe('laptop share card route', () => {
  const CACHE_CONTROL = 'public, s-maxage=3600, stale-while-revalidate=86400';

  it('redirects a slug with no published laptop to the site-wide card instead of rendering one', async () => {
    data.getLaptopBySlug.mockResolvedValueOnce(null);
    const response = await LaptopOpengraphImage({ params: { slug: 'no-such-laptop' } });
    expect(data.getLaptopBySlug).toHaveBeenLastCalledWith('no-such-laptop');
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('/opengraph-image');
    expect(response).not.toBeInstanceOf(ImageResponse);
    expect(response.headers.get('cache-control')).toBe(CACHE_CONTROL);
  });

  it('draws the card of a published laptop', async () => {
    data.getLaptopBySlug.mockResolvedValueOnce(LAPTOP);
    const response = await LaptopOpengraphImage({ params: { slug: LAPTOP.slug } });
    expect(response).toBeInstanceOf(ImageResponse);
    expect(response.headers.get('cache-control')).toBe(CACHE_CONTROL);
    expect(await pngSize(response)).toEqual([1200, 630]);
  }, 30_000);

  it('has alt text that holds for every card', () => {
    expect(shareCardAlt).toMatch(/^Specification card for this laptop: brand and model name/);
  });
});

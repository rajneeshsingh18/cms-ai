import { ImageResponse } from 'next/og';
import { createElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import PhoneOpengraphImage, { alt as shareCardAlt } from '@/app/(public)/phones/[slug]/opengraph-image';
import {
  brandCrumbs,
  brandDescription,
  brandList,
  brandTitle,
  firstPosition,
  lowestPriceFrom,
  phoneListItems,
  phonesCrumbs,
  phonesDescription,
  phonesPageHref,
  phonesPageSummary,
} from '@/components/phones/listing/listing';
import {
  BAND_FALLBACK,
  bandFontSize,
  cardText,
  cardUpperCase,
  fallbackShareCard,
  modelTitle,
  phoneShareCard,
  SHARE_CARD_SIZE,
  shareCardElement,
  titleFontSize,
} from '@/components/phones/listing/share-card';
import { latestDate, phoneSitemapEntries } from '@/components/phones/listing/sitemap';
import type { PhoneIndexEntry } from '@/lib/phones/data';
import { getPalette } from '@/lib/phones/palettes';
import type { PhoneDetail } from '@/lib/phones/types';
import { absoluteUrl } from '@/lib/site';

// The share card route reads phones through these; each test decides what it finds.
const data = vi.hoisted(() => ({
  getPhoneBySlug: vi.fn<(slug: string) => Promise<PhoneDetail | null>>(),
  getPublishedPhoneEntries: vi.fn<() => Promise<PhoneIndexEntry[]>>(),
}));
vi.mock('@/lib/phones/data', () => data);

/** Checks the PNG signature and returns the image's [width, height]. */
async function pngSize(response: Response): Promise<number[]> {
  expect(response.headers.get('content-type')).toBe('image/png');
  const png = new Uint8Array(await response.arrayBuffer());
  expect([...png.slice(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const header = new DataView(png.buffer, png.byteOffset + 16, 8);
  return [header.getUint32(0), header.getUint32(4)];
}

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
  keyLine: '6.8" display · Snapdragon 8 Gen 2 · 200 MP camera · 5,000 mAh',
  colorHex: '#2b2b2e',
  rearLensCount: 4,
  headline: null,
  specs: {
    display: { sizeInches: 6.8, refreshRate: 120 },
    performance: { chipset: 'Snapdragon 8 Gen 2' },
    cameras: [
      { role: 'main', megapixels: 200 },
      { role: 'ultrawide', megapixels: 12 },
      { role: 'telephoto', megapixels: 10, zoom: '3x' },
      { role: 'periscope', megapixels: 10, zoom: '10x' },
    ],
    battery: { capacityMah: 5000 },
  },
  variants: [{ ramGb: 12, storageGb: 256, price: 124999 }],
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

describe('listing URLs and breadcrumbs', () => {
  it('keeps page 1 at /phones and numbers the rest', () => {
    expect(phonesPageHref(1)).toBe('/phones');
    expect(phonesPageHref(0)).toBe('/phones');
    expect(phonesPageHref(2)).toBe('/phones/page/2');
    expect(firstPosition(1, 12)).toBe(1);
    expect(firstPosition(3, 12)).toBe(25);
  });

  it('builds Home › Phones (› Page N) and Home › Phones › Brand', () => {
    expect(phonesCrumbs()).toEqual([
      { name: 'Home', path: '/' },
      { name: 'Phones', path: '/phones' },
    ]);
    expect(phonesCrumbs(2).at(-1)).toEqual({ name: 'Page 2', path: '/phones/page/2' });
    expect(brandCrumbs('Samsung', 'samsung')).toEqual([
      { name: 'Home', path: '/' },
      { name: 'Phones', path: '/phones' },
      { name: 'Samsung', path: '/phones/brand/samsung' },
    ]);
  });

  it('lists the phones on a page as ItemList entries', () => {
    expect(phoneListItems([PHONE])).toEqual([
      { name: 'Samsung Galaxy S23 Ultra', path: '/phones/samsung-galaxy-s23-ultra' },
    ]);
  });
});

describe('listing copy', () => {
  it.each([
    [[], ''],
    [['Samsung'], 'Samsung'],
    [['Samsung', 'Google'], 'Samsung and Google'],
    [['Samsung', 'Google', 'OnePlus'], 'Samsung, Google and OnePlus'],
    [['Samsung', 'Google', 'OnePlus', 'Xiaomi'], 'Samsung, Google, OnePlus and 1 more brand'],
    [['Samsung', 'Google', 'OnePlus', 'Xiaomi', 'Vivo'], 'Samsung, Google, OnePlus and 2 more brands'],
  ])('names the brands %j as "%s"', (names, expected) => {
    expect(brandList(names.map((brand) => ({ brand })))).toBe(expected);
  });

  it('describes /phones from its real counts', () => {
    expect(phonesDescription(3, [{ brand: 'Samsung' }, { brand: 'Google' }])).toBe(
      'Specifications and prices in India for 3 phones from Samsung and Google, newest launch first, with our scores where we have reviewed them.',
    );
    expect(phonesDescription(1, [{ brand: 'Google' }])).toContain('for 1 phone from Google');
    expect(phonesDescription(0, [])).toBe(
      'Phone specifications, prices in India and reviews. The first phones are on their way.',
    );
  });

  it('summarises an archive page', () => {
    expect(phonesPageSummary(2, 12, 30)).toBe('Phones 13–24 of 30, newest launch first.');
    expect(phonesPageSummary(3, 12, 25)).toBe('Phone 25 of 25, newest launch first.');
  });

  it('quotes the lowest known price on a brand hub, and none when no phone has one', () => {
    expect(lowestPriceFrom([{ priceFrom: 124999 }, { priceFrom: null }, { priceFrom: 74999 }])).toBe(74999);
    expect(lowestPriceFrom([{ priceFrom: null }])).toBeNull();
    expect(brandDescription('Samsung', [{ priceFrom: 124999 }, { priceFrom: 74999 }])).toBe(
      'Specifications and prices in India for 2 Samsung phones, newest launch first. Prices start at ₹74,999.',
    );
    expect(brandDescription('Google', [{ priceFrom: null }])).toBe(
      'Specifications and prices in India for 1 Google phone, newest launch first.',
    );
    expect(brandTitle('Google')).toBe('Google phones: specs, prices and reviews');
  });
});

describe('phoneSitemapEntries', () => {
  const entries: PhoneIndexEntry[] = [
    {
      slug: 'google-pixel-9-pro',
      brandSlug: 'google',
      updatedAt: '2026-12-03T10:00:00.000Z',
      imageUrl: 'https://images.example.com/pixel.jpg?w=1200&h=1200',
      noindex: false,
    },
    {
      slug: 'samsung-galaxy-s23-ultra',
      brandSlug: 'samsung',
      updatedAt: '2026-12-01T10:00:00.000Z',
      imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/phones/s23-ultra.png',
      noindex: false,
    },
    {
      slug: 'samsung-galaxy-s23',
      brandSlug: 'samsung',
      updatedAt: '2026-12-02T10:00:00.000Z',
      imageUrl: null,
      noindex: true,
    },
  ];

  it('finds the newest date', () => {
    expect(latestDate([])).toBeNull();
    expect(latestDate(['2026-01-01T00:00:00.000Z', '2026-03-01T00:00:00.000Z', '2026-02-01T00:00:00.000Z'])).toEqual(
      new Date('2026-03-01T00:00:00.000Z'),
    );
  });

  it('adds nothing while no phone is published', () => {
    expect(phoneSitemapEntries([], 12)).toEqual([]);
  });

  it('lists /phones, archive pages, brand hubs and indexable phones with their own dates', () => {
    const sitemap = phoneSitemapEntries(entries, 2);
    const byUrl = new Map(sitemap.map((entry) => [entry.url, entry]));

    expect(byUrl.get(absoluteUrl('/phones'))?.lastModified).toEqual(new Date('2026-12-03T10:00:00.000Z'));
    expect(byUrl.has(absoluteUrl('/phones/page/2'))).toBe(true);
    expect(byUrl.has(absoluteUrl('/phones/page/3'))).toBe(false);
    // A brand hub changes when any of its phones does.
    expect(byUrl.get(absoluteUrl('/phones/brand/samsung'))?.lastModified).toEqual(new Date('2026-12-02T10:00:00.000Z'));
    expect(byUrl.get(absoluteUrl('/phones/brand/google'))?.lastModified).toEqual(new Date('2026-12-03T10:00:00.000Z'));
    expect(byUrl.get(absoluteUrl('/phones/samsung-galaxy-s23-ultra'))?.lastModified).toEqual(
      new Date('2026-12-01T10:00:00.000Z'),
    );
    // noindex phones stay on the listings but out of the sitemap.
    expect(byUrl.has(absoluteUrl('/phones/samsung-galaxy-s23'))).toBe(false);
    expect(sitemap).toHaveLength(6);
  });

  it('adds the first product image, XML-escaped', () => {
    const sitemap = phoneSitemapEntries(entries, 12);
    const imageOf = (slug: string): string[] | undefined =>
      sitemap.find((entry) => entry.url === absoluteUrl(`/phones/${slug}`))?.images;
    expect(imageOf('google-pixel-9-pro')).toEqual(['https://images.example.com/pixel.jpg?w=1200&amp;h=1200']);
    expect(imageOf('samsung-galaxy-s23-ultra')).toEqual([
      'https://res.cloudinary.com/demo/image/upload/c_pad,b_white,w_1200,h_1200,f_jpg,q_auto/v1/phones/s23-ultra.png',
    ]);
  });
});

describe('share card', () => {
  it('drops a brand the model name repeats', () => {
    expect(modelTitle('Google', 'Google Pixel 9 Pro')).toBe('Pixel 9 Pro');
    expect(modelTitle('Samsung', 'Galaxy S23 Ultra')).toBe('Galaxy S23 Ultra');
    expect(modelTitle('OnePlus', 'OnePlus')).toBe('OnePlus');
  });

  it('sets shorter names in bigger type', () => {
    expect(titleFontSize('Pixel 9')).toBeGreaterThan(titleFontSize('Galaxy S23 Ultra'));
    expect(titleFontSize('Galaxy S23 Ultra')).toBeGreaterThan(titleFontSize('Galaxy Z Fold7 Special Edition 5G'));
    // The band shrinks its type so the longest allowed headline (32 characters) still fits.
    expect(bandFontSize('200MP camera')).toBe(46);
    expect(bandFontSize('x'.repeat(32))).toBeLessThan(bandFontSize('x'.repeat(24)));
  });

  it('takes every value from the phone, with the light palette', () => {
    const card = phoneShareCard(PHONE);
    expect(card).toMatchObject({
      eyebrow: 'Samsung',
      title: 'Galaxy S23 Ultra',
      keyLine: PHONE.keyLine,
      band: '200MP camera',
      priceFrom: 124999,
      score: 8.8,
      bodyHex: '#2b2b2e',
      lensCount: 4,
    });
    expect(card.colors).toEqual(getPalette('navy').light);
    expect(phoneShareCard({ ...PHONE, headline: '  7 years of updates ' }).band).toBe('7 years of updates');
    expect(phoneShareCard({ ...PHONE, specs: {}, priceFrom: null, score: null })).toMatchObject({
      band: BAND_FALLBACK,
      priceFrom: null,
      score: null,
    });
  });

  it('has a neutral fallback with no price or score', () => {
    expect(fallbackShareCard()).toMatchObject({ priceFrom: null, score: null, colors: getPalette('graphite').light });
  });

  // Satori rejects layouts it cannot draw (such as a div with several children and no display: flex),
  // so a real render through next/og is the check that matters. No network: every glyph is in the bundled font.
  it.each([
    ['phone', phoneShareCard(PHONE)],
    ['fallback', fallbackShareCard()],
  ])(
    'renders the %s card as a 1200×630 PNG',
    async (_name, card) => {
      const response = new ImageResponse(shareCardElement(card), SHARE_CARD_SIZE);
      expect(response.headers.get('content-type')).toBe('image/png');
      const png = new Uint8Array(await response.arrayBuffer());
      expect([...png.slice(0, 8)]).toEqual([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
      const header = new DataView(png.buffer, png.byteOffset + 16, 8);
      expect([header.getUint32(0), header.getUint32(4)]).toEqual([1200, 630]);
    },
    30_000,
  );
});

describe('share card text', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('keeps only what the bundled font draws', () => {
    expect(cardText(PHONE.keyLine)).toBe(PHONE.keyLine);
    expect(cardText('Snapdragon® 8 Gen 2 – “Ultra”')).toBe('Snapdragon® 8 Gen 2 – “Ultra”');
    expect(cardText('Best phone under ₹30,000')).toBe('Best phone under Rs 30,000');
    expect(cardText('(₹ 24,999)')).toBe('(Rs 24,999)');
    expect(cardText('under₹30k')).toBe('under Rs 30k');
    expect(cardText('📸 Camera king 👍🏽')).toBe('Camera king');
    expect(cardText('Fast→faster')).toBe('Fast faster');
    expect(cardText('Dimensity 7300\u{2011}Energy')).toBe('Dimensity 7300-Energy');
    expect(cardText('Ÿ Őrange \u{FF15}G')).toBe('Y Orange 5G'); // U+FF15: full-width 5
    // Digits in Indian and Arabic scripts keep their values: Devanagari, Bengali, Tamil, Arabic-Indic.
    expect(cardText('Galaxy S२३ ₹७९,९९९')).toBe('Galaxy S23 Rs 79,999');
    expect(cardText('৫জি ௧௨ ٤٥')).toBe('5 12 45');
    // Mathematical (U+1D7D9 double-struck 1, U+1D7F0 sans-serif bold 4) and full-width digits too.
    expect(cardText('\u{1D7D9}\u{1D7F0}\u{FF10}')).toBe('140');
    // Decomposed accents are recomposed; a symbol is dropped, never simplified into another one (≠ is not =).
    expect(cardText('Cafe\u{301} ≠ shop')).toBe('Café shop');
    expect(cardText('  7 years\n of\tupdates ')).toBe('7 years of updates');
    expect(cardText('📱')).toBe('');
  });

  it('upper-cases only into letters the font has', () => {
    expect(cardUpperCase('ÿ µ ß ı œ')).toBe('Y µ SS I Œ');
  });

  it('cleans every text on the card, and falls back when a headline has nothing drawable', () => {
    expect(
      phoneShareCard({
        ...PHONE,
        brand: ' Samsung 📱',
        model: 'Galaxy S23 Ultra ✓',
        headline: '🔥 Under ₹1,25,000 🔥',
      }),
    ).toMatchObject({ eyebrow: 'Samsung', title: 'Galaxy S23 Ultra', band: 'Under Rs 1,25,000' });
    expect(phoneShareCard({ ...PHONE, brand: 'Google 📱', model: 'Google Pixel 9 Pro' }).title).toBe('Pixel 9 Pro');
    expect(phoneShareCard({ ...PHONE, headline: '🔥🔥' }).band).toBe('200MP camera');
  });

  // next/og fetches a font from Google Fonts, or an emoji from a CDN, for any glyph the bundled font lacks, and
  // a failed emoji fetch fails the render (at build time, the build). Whatever an editor types must draw offline.
  it('renders any text an editor can enter without a network request', async () => {
    const fetch = vi.fn(() => Promise.reject(new Error('offline')));
    vi.stubGlobal('fetch', fetch);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);

    // Control: a glyph the font lacks does make next/og fetch, so the stub would see a leak.
    const control = createElement('div', { style: { display: 'flex' } }, 'Rs ₹');
    expect(await pngSize(new ImageResponse(control, SHARE_CARD_SIZE))).toEqual([1200, 630]);
    expect(fetch).toHaveBeenCalled();
    fetch.mockClear();

    // Every character cardText can produce, from the whole Basic Multilingual Plane plus emoji sequences.
    const everything = `${Array.from({ length: 0x10000 }, (_, code) => String.fromCharCode(code)).join('')}📸👍🏽🇮🇳1\u{FE0F}\u{20E3}`;
    const drawn = [...new Set(cardText(everything))].join('');
    const hostile = {
      ...PHONE,
      brand: '📸 Samsung→',
      model: 'Galaxy S23 Ultra ≥ ₹1,24,999',
      headline: 'Best under ₹30,000 🔥',
      keyLine: `${PHONE.keyLine} ≈ ★★★★☆`,
    };
    const cards = [
      phoneShareCard(hostile),
      { ...phoneShareCard(PHONE), eyebrow: drawn, title: drawn, keyLine: drawn, band: drawn },
    ];
    for (const card of cards) {
      expect(await pngSize(new ImageResponse(shareCardElement(card), SHARE_CARD_SIZE))).toEqual([1200, 630]);
    }
    expect(fetch).not.toHaveBeenCalled();
  }, 30_000);
});

describe('phone share card route', () => {
  const CACHE_CONTROL = 'public, s-maxage=3600, stale-while-revalidate=86400';

  it('redirects a slug with no published phone to the site-wide card instead of rendering one', async () => {
    data.getPhoneBySlug.mockResolvedValueOnce(null);
    const response = await PhoneOpengraphImage({ params: { slug: 'no-such-phone' } });
    expect(data.getPhoneBySlug).toHaveBeenLastCalledWith('no-such-phone');
    expect(response.status).toBe(307);
    expect(response.headers.get('location')).toBe('/opengraph-image');
    // An empty response, not a 1200×630 render: a made-up URL costs a lookup. Cached like the card itself.
    expect(response).not.toBeInstanceOf(ImageResponse);
    expect(response.body).toBeNull();
    expect(response.headers.get('cache-control')).toBe(CACHE_CONTROL);
  });

  it('draws the card of a published phone', async () => {
    data.getPhoneBySlug.mockResolvedValueOnce(PHONE);
    const response = await PhoneOpengraphImage({ params: { slug: PHONE.slug } });
    expect(response).toBeInstanceOf(ImageResponse);
    expect(response.headers.get('cache-control')).toBe(CACHE_CONTROL);
    expect(await pngSize(response)).toEqual([1200, 630]);
  }, 30_000);

  it('has alt text that holds for every card, with or without a price and score', () => {
    expect(shareCardAlt).toMatch(/^Specification card for this phone: brand and model name/);
    expect(shareCardAlt).toMatch(/the starting price and our score where known$/);
  });
});

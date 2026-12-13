import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import postcss, { type Root } from 'postcss';
import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import PhoneCard from '@/components/PhoneCard';
import KeySpecs from '@/components/phones/page/KeySpecs';
import PhoneHero from '@/components/phones/page/PhoneHero';
import PricesSection from '@/components/phones/page/PricesSection';
import QuickAnswers from '@/components/phones/page/QuickAnswers';
import RelatedPhones from '@/components/phones/page/RelatedPhones';
import ReviewSection from '@/components/phones/page/ReviewSection';
import SectionNav, { FOCUS_CLEARANCE, focusOverlap } from '@/components/phones/page/SectionNav';
import SpecsSection from '@/components/phones/page/SpecsSection';
import {
  bandFontSize,
  bubbleTier,
  cameraBubbles,
  countupParts,
  demoteHeadings,
  designFacts,
  factValueClass,
  growStyle,
  hasReview,
  heroPrice,
  lastTileSpan,
  nameFontSize,
  nameParts,
  ratingCountLabel,
  ringOffset,
  sectionNavItems,
  sortStores,
  starClipPercent,
  valueSizeClass,
  wasUpdated,
} from '@/components/phones/page/helpers';
import { buildSpecTable, formatLongDate, phoneTitle, quickAnswers } from '@/lib/phones/format';
import type { PhoneDetail, PhoneSpecs, StoreLink } from '@/lib/phones/types';
import { siteConfig } from '@/lib/site';

// PhoneCard's link prefetches through the App Router, which is not mounted here; a plain link renders the same text.
vi.mock('@/components/HoverPrefetchLink', async () => {
  const { createElement } = await import('react');
  return {
    default: ({ href, className, children }: { href: string; className?: string; children?: React.ReactNode }) =>
      createElement('a', { href, className }, children),
  };
});

const source = (path: string): string =>
  readFileSync(fileURLToPath(new URL(`../../src/${path}`, import.meta.url)), 'utf8');

const CLAMP = /^clamp\((\d+(?:\.\d+)?)rem, (\d+(?:\.\d+)?)cqi, (\d+(?:\.\d+)?)rem\)$/;

function clampParts(value: string): { min: number; fluid: number; max: number } {
  const match = CLAMP.exec(value);
  if (!match) throw new Error(`not a clamp(): ${value}`);
  return { min: Number(match[1]), fluid: Number(match[2]), max: Number(match[3]) };
}

describe('nameParts', () => {
  it('splits the brand off the front of the name', () => {
    expect(nameParts('Samsung Galaxy S23 Ultra', 'Samsung')).toEqual({ brand: 'Samsung', model: 'Galaxy S23 Ultra' });
  });

  it('matches the brand case-insensitively and keeps the name’s spelling', () => {
    expect(nameParts('OnePlus 13', 'oneplus')).toEqual({ brand: 'OnePlus', model: '13' });
  });

  it('keeps the whole name when there is no brand prefix to split', () => {
    expect(nameParts('Nothing', 'Nothing')).toEqual({ brand: null, model: 'Nothing' });
    expect(nameParts('Pixel 9', '')).toEqual({ brand: null, model: 'Pixel 9' });
    expect(nameParts('Samsungx Note', 'Samsung')).toEqual({ brand: null, model: 'Samsungx Note' });
  });
});

describe('nameFontSize', () => {
  it('sizes a typical model name for two lines', () => {
    expect(nameFontSize('Galaxy S23 Ultra')).toBe('clamp(3.5rem, 29.5cqi, 9.75rem)');
  });

  it('caps very short names', () => {
    expect(nameFontSize('15')).toBe('clamp(3.5rem, 34cqi, 10rem)');
  });

  it('always fits the longest word on a line and returns a valid clamp()', () => {
    const names = [
      'X',
      'Pixel 9 Pro',
      'Redmi Note 13 Pro+ 5G',
      'Galaxy Z Fold6 Special Edition 5G',
      'ThinkPhone2024XL',
    ];
    for (const name of names) {
      const { min, fluid, max } = clampParts(nameFontSize(name));
      const longest = Math.max(...name.split(' ').map((word) => word.length));
      expect(fluid * 0.56 * longest, name).toBeLessThanOrEqual(100);
      expect(min, name).toBeLessThanOrEqual(max);
      expect(min, name).toBeGreaterThan(0);
    }
  });

  it('never grows as a name gets longer', () => {
    const sizes = ['Edge', 'Edge 50', 'Edge 50 Pro', 'Edge 50 Pro Plus', 'Edge 50 Pro Plus Racing'].map(
      (name) => clampParts(nameFontSize(name)).max,
    );
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
  });
});

describe('bandFontSize', () => {
  it('caps short headlines and steps down for long ones', () => {
    expect(bandFontSize('200MP camera')).toBe('clamp(1.75rem, 16cqi, 6.5rem)');
    expect(bandFontSize('Seven years of OS updates')).toBe('clamp(1.75rem, 15cqi, 6.5rem)');
  });
});

describe('cameraBubbles', () => {
  const specs: PhoneSpecs = {
    cameras: [
      { role: 'ultrawide', megapixels: 12 },
      { role: 'main', megapixels: 200 },
      { role: 'telephoto', megapixels: 10, zoom: '3x' },
      { role: 'periscope', megapixels: 10, zoom: '10x' },
      { role: 'front', megapixels: 12 },
    ],
  };

  it('puts the main camera first and leaves out front cameras', () => {
    const bubbles = cameraBubbles(specs);
    expect(bubbles.map(({ megapixels, label, primary }) => ({ megapixels, label, primary }))).toEqual([
      { megapixels: '200', label: 'Wide', primary: true },
      { megapixels: '12', label: 'Ultra-wide', primary: false },
      { megapixels: '10', label: 'Telephoto 3x', primary: false },
      { megapixels: '10', label: 'Periscope 10x', primary: false },
    ]);
    expect(new Set(bubbles.map((bubble) => bubble.key)).size).toBe(bubbles.length);
  });

  it('formats fractional megapixels and plain roles', () => {
    expect(
      cameraBubbles({
        cameras: [
          { role: 'main', megapixels: 12.5 },
          { role: 'telephoto', megapixels: 12 },
          { role: 'macro', megapixels: 5 },
        ],
      }).map((bubble) => `${bubble.megapixels} ${bubble.label}`),
    ).toEqual(['12.5 Wide', '12 Telephoto', '5 Macro']);
  });

  it('is empty without rear cameras', () => {
    expect(cameraBubbles({})).toEqual([]);
    expect(cameraBubbles({ cameras: [{ role: 'front', megapixels: 12 }] })).toEqual([]);
  });
});

describe('bubbleTier', () => {
  it('shrinks the bubbles as cameras are added and switches to two columns at six', () => {
    expect(bubbleTier(1)).toEqual(bubbleTier(3));
    expect(bubbleTier(3).grid).toBe(false);
    expect(bubbleTier(4)).toEqual(bubbleTier(5));
    expect(bubbleTier(4)).not.toEqual(bubbleTier(3));
    expect(bubbleTier(5).grid).toBe(false);
    expect(bubbleTier(6).grid).toBe(true);
    expect(bubbleTier(8)).toEqual(bubbleTier(6));
  });
});

describe('heroPrice', () => {
  const variants = [
    { ramGb: 12, storageGb: 512, price: 134999 },
    { ramGb: 12, storageGb: 256, price: 124999 },
  ];

  it('labels the lowest launch price as such', () => {
    expect(heroPrice({ priceFrom: 124999, variants, stores: [] })).toEqual({ amount: 124999, label: 'Launch price' });
  });

  it('labels a store price as the lowest store price', () => {
    const stores: StoreLink[] = [{ store: 'Shop', url: 'https://example.com/p', price: 99999 }];
    expect(heroPrice({ priceFrom: 99999, variants: [{ ramGb: 8, storageGb: 128 }], stores })).toEqual({
      amount: 99999,
      label: 'Lowest store price',
    });
  });

  it('falls back to a plain label, and to null without a price', () => {
    expect(heroPrice({ priceFrom: 50000, variants: [], stores: [] })).toEqual({ amount: 50000, label: 'Price' });
    expect(heroPrice({ priceFrom: null, variants, stores: [] })).toBeNull();
    expect(heroPrice({ priceFrom: 0, variants, stores: [] })).toBeNull();
  });
});

describe('sortStores', () => {
  it('lists the cheapest first and unpriced stores last, in their order', () => {
    const stores: StoreLink[] = [
      { store: 'A', url: 'https://a.example' },
      { store: 'B', url: 'https://b.example', price: 120000 },
      { store: 'C', url: 'https://c.example', price: 110000 },
      { store: 'D', url: 'https://d.example' },
      { store: 'E', url: 'https://e.example', price: 110000 },
    ];
    expect(sortStores(stores).map((store) => store.store)).toEqual(['C', 'E', 'B', 'A', 'D']);
    expect(stores.map((store) => store.store)).toEqual(['A', 'B', 'C', 'D', 'E']);
  });
});

describe('dates', () => {
  it('shows an update only when it came more than a day after publishing', () => {
    expect(wasUpdated('2026-12-01T10:00:00.000Z', '2026-12-01T18:00:00.000Z')).toBe(false);
    expect(wasUpdated('2026-12-01T10:00:00.000Z', '2026-12-02T10:00:00.000Z')).toBe(false);
    expect(wasUpdated('2026-12-01T10:00:00.000Z', '2026-12-03T09:00:00.000Z')).toBe(true);
  });
});

describe('ratings', () => {
  it('fills the star row along the star shapes', () => {
    expect(starClipPercent(0)).toBe(0);
    expect(starClipPercent(4)).toBe(80);
    expect(starClipPercent(4.5)).toBe(90);
    expect(starClipPercent(3.2)).toBe(65.24);
    expect(starClipPercent(5)).toBe(100);
  });

  it('clamps out-of-range averages', () => {
    expect(starClipPercent(-1)).toBe(0);
    expect(starClipPercent(7)).toBe(100);
    expect(starClipPercent(Number.NaN)).toBe(0);
  });

  it('counts reader ratings in words', () => {
    expect(ratingCountLabel(1)).toBe('1 reader rating');
    expect(ratingCountLabel(0)).toBe('0 reader ratings');
    expect(ratingCountLabel(1204)).toBe('1,204 reader ratings');
  });

  it('leaves the right share of the score ring undrawn', () => {
    expect(ringOffset(8.8)).toBe(0.12);
    expect(ringOffset(10)).toBe(0);
    expect(ringOffset(0)).toBe(1);
    expect(ringOffset(12)).toBe(0);
    expect(ringOffset(-3)).toBe(1);
  });

  it('writes data-grow bars as scaleX from the left', () => {
    expect(growStyle(8, 10)).toEqual({ transform: 'scaleX(0.8)', transformOrigin: 'left' });
    expect(growStyle(12, 10)).toEqual({ transform: 'scaleX(1)', transformOrigin: 'left' });
    expect(growStyle(5, 0)).toEqual({ transform: 'scaleX(0)', transformOrigin: 'left' });
  });
});

describe('countupParts', () => {
  it('splits plain numbers from their units', () => {
    expect(countupParts('5,000 mAh')).toEqual({ value: 5000, decimals: 0, suffix: ' mAh' });
    expect(countupParts('6.8"')).toEqual({ value: 6.8, decimals: 1, suffix: '"' });
    expect(countupParts('6.82"')).toEqual({ value: 6.82, decimals: 2, suffix: '"' });
    expect(countupParts('200 MP')).toEqual({ value: 200, decimals: 0, suffix: ' MP' });
    expect(countupParts('12 GB')).toEqual({ value: 12, decimals: 0, suffix: ' GB' });
    expect(countupParts('1,24,999')).toEqual({ value: 124999, decimals: 0, suffix: '' });
  });

  it('leaves text, ranges and differently formatted numbers alone', () => {
    expect(countupParts('Snapdragon 8 Gen 2')).toBeNull();
    expect(countupParts('A17 Pro')).toBeNull();
    expect(countupParts('8/12 GB')).toBeNull();
    expect(countupParts('2 x 12 MP')).toBeNull();
    // <Countup> would print "5,000": never show two versions of one value.
    expect(countupParts('5000 mAh')).toBeNull();
  });
});

describe('key-spec layout', () => {
  it('gives figures the largest size and long names smaller ones', () => {
    expect(valueSizeClass('5,000 mAh')).toBe(valueSizeClass('6.8"'));
    expect(valueSizeClass('Snapdragon 8 Gen 2')).not.toBe(valueSizeClass('5,000 mAh'));
    expect(valueSizeClass('Android 14, One UI 6.1 with seven years')).not.toBe(valueSizeClass('Snapdragon 8 Gen 2'));
  });

  it('stretches the last tile over an incomplete row', () => {
    expect(lastTileSpan(6)).toBe('');
    expect(lastTileSpan(5)).toBe('col-span-2 sm:col-span-2');
    expect(lastTileSpan(4)).toBe('sm:col-span-3');
    expect(lastTileSpan(3)).toBe('col-span-2 sm:col-span-1');
    expect(lastTileSpan(2)).toBe('sm:col-span-2');
    expect(lastTileSpan(1)).toBe('col-span-2 sm:col-span-3');
  });
});

describe('designFacts', () => {
  it('lists the build rows, worded as in the spec table, without colours', () => {
    const facts = designFacts({
      build: { heightMm: 163.4, widthMm: 78.1, thicknessMm: 8.9, weightG: 234, ipRating: 'IP68' },
      extras: [
        { group: 'design', label: 'Stylus', value: 'Built-in pen' },
        { group: 'audio', label: 'Tuning', value: 'Stereo' },
      ],
    });
    expect(facts).toEqual([
      { label: 'Dimensions', value: '163.4 × 78.1 × 8.9 mm' },
      { label: 'Weight', value: '234 g' },
      { label: 'Water and dust', value: 'IP68' },
      { label: 'Stylus', value: 'Built-in pen' },
    ]);
  });

  it('keeps dimensions as entered, to two decimals', () => {
    expect(designFacts({ build: { heightMm: 162.65, widthMm: 76.53, thicknessMm: 7.85 } })).toEqual([
      { label: 'Dimensions', value: '162.65 × 76.53 × 7.85 mm' },
    ]);
  });

  it('is empty without build data', () => {
    expect(designFacts({})).toEqual([]);
  });

  it('sets short facts as figures and long ones as text', () => {
    expect(factValueClass('234 g')).toContain('font-condensed');
    expect(factValueClass('Aluminium frame, glass front and back')).toContain('text-base');
  });
});

describe('review helpers', () => {
  const empty = { score: null, verdict: null, pros: [], cons: [], reviewHtml: '', subScores: {} };

  it('shows the review section when the editor wrote anything', () => {
    expect(hasReview(empty)).toBe(false);
    expect(hasReview({ ...empty, verdict: '   ' })).toBe(false);
    expect(hasReview({ ...empty, score: 8.8 })).toBe(true);
    expect(hasReview({ ...empty, verdict: 'Worth it.' })).toBe(true);
    expect(hasReview({ ...empty, cons: ['Heavy'] })).toBe(true);
    expect(hasReview({ ...empty, reviewHtml: '<p>Full review</p>' })).toBe(true);
    expect(hasReview({ ...empty, subScores: { camera: 9 } })).toBe(true);
  });

  it('moves review headings one level down', () => {
    expect(demoteHeadings('<h1>A</h1><h2 id="b">B</h2><h3>C</h3><H4>D</H4><h5>E</h5><h6>F</h6>')).toBe(
      '<h2>A</h2><h3 id="b">B</h3><h4>C</h4><h5>D</h5><h6>E</h6><h6>F</h6>',
    );
  });

  it('leaves other tags alone', () => {
    const html = '<header><hr><p>h2 and <b>h3</b></p></header>';
    expect(demoteHeadings(html)).toBe(html);
  });
});

describe('sectionNavItems', () => {
  it('lists every section in page order', () => {
    expect(sectionNavItems({ specs: true, review: true, questions: true })).toEqual([
      { id: 'overview', label: 'Overview' },
      { id: 'prices', label: 'Prices' },
      { id: 'specs', label: 'Specs' },
      { id: 'review', label: 'Review' },
      { id: 'reader-reviews', label: 'Ratings' },
      { id: 'questions', label: 'Questions' },
    ]);
  });

  it('keeps only the sections that exist', () => {
    expect(sectionNavItems({ specs: false, review: false, questions: false }).map((item) => item.id)).toEqual([
      'overview',
      'prices',
      'reader-reviews',
    ]);
  });
});

/*
 * Server-rendered markup of the page's own sections. The test transform
 * compiles JSX to React.createElement (tsconfig keeps JSX for Next), so React
 * must be in scope while the components render.
 */
describe('page markup', () => {
  beforeAll(() => {
    (globalThis as { React?: typeof React }).React = React;
  });

  /** A made-up phone with every field filled in. */
  const PHONE: PhoneDetail = {
    id: 'phone-1',
    slug: 'acme-nova-5-ultra',
    brand: 'Acme',
    brandSlug: 'acme',
    model: 'Nova 5 Ultra',
    name: 'Acme Nova 5 Ultra',
    tagline: 'A test phone with every field filled in',
    imageUrl: null,
    imageAlt: null,
    palette: 'navy',
    score: 8.8,
    priceFrom: 124999,
    launchDate: '2026-02-01T00:00:00.000Z',
    publishedAt: '2026-11-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    keyLine: '',
    colorHex: '#1f2937',
    rearLensCount: 4,
    headline: null,
    specs: {
      display: { sizeInches: 6.8, refreshRate: 120, type: 'OLED' },
      performance: { chipset: 'Test Chip 3', process: '4 nm' },
      cameras: [
        { role: 'main', megapixels: 200 },
        { role: 'ultrawide', megapixels: 12 },
        { role: 'telephoto', megapixels: 10, zoom: '3x' },
        { role: 'periscope', megapixels: 10, zoom: '10x' },
        { role: 'front', megapixels: 12 },
      ],
      battery: { capacityMah: 5000, wiredW: 45 },
      build: { heightMm: 163.4, widthMm: 78.1, thicknessMm: 8.9, weightG: 234, ipRating: 'IP68' },
      software: { os: 'Android 16' },
    },
    variants: [
      { ramGb: 12, storageGb: 512, price: 134999 },
      { ramGb: 12, storageGb: 256, price: 124999 },
    ],
    colors: [{ name: 'Black', hex: '#111111' }],
    stores: [
      { store: 'Shop B', url: 'https://shop-b.example/p' },
      { store: 'Shop A', url: 'https://shop-a.example/p', price: 119999 },
    ],
    priceUpdatedAt: '2026-12-01T00:00:00.000Z',
    subScores: { camera: 9, battery: 8.5 },
    verdict: 'A test verdict.',
    pros: ['First pro', 'Second pro'],
    cons: ['Only con'],
    reviewHtml: '<h2 id="camera">Camera</h2><p>Body text.</p>',
    reviewer: null,
    metaTitle: null,
    metaDescription: null,
    ogImageUrl: null,
    noindex: false,
    published: true,
    createdAt: '2026-10-01T10:00:00.000Z',
    readerReviews: { stats: { count: 5, average: 4.4, distribution: [0, 0, 1, 1, 3] }, latest: [] },
  };

  /** The page's clock, as page.tsx passes it down. */
  const NOW = Date.parse('2026-12-10T00:00:00Z');
  /** PHONE, announced for a launch after NOW. */
  const ANNOUNCED: PhoneDetail = { ...PHONE, launchDate: '2027-02-25T00:00:00.000Z' };

  const render = (element: React.ReactElement): string => renderToStaticMarkup(element);
  /** Visible text with tags as word breaks. */
  const text = (html: string): string =>
    html
      .replace(/<[^>]+>/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  const hero = (): string => render(React.createElement(PhoneHero, { phone: PHONE, now: NOW }));
  const answersFor = (phone: PhoneDetail): ReturnType<typeof quickAnswers> =>
    quickAnswers({
      name: phone.name,
      specs: phone.specs,
      variants: phone.variants,
      priceFrom: phone.priceFrom,
      launchDate: phone.launchDate,
      now: NOW,
    });

  it('renders the poster with one h1 that reads as the full name', () => {
    const html = hero();
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(text(/<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? '')).toBe('Acme Nova 5 Ultra');
    expect(html).toContain('id="overview"');
    expect(html).toContain('--pl-paper');
  });

  it('keeps motion attributes out of the poster', () => {
    expect(hero()).not.toMatch(/data-(reveal|draw|grow|countup)/);
  });

  it('shows price, launch, score, reader rating, band and a bubble per rear camera', () => {
    const html = hero();
    const visible = text(html);
    expect(visible).toContain('Launch price From ₹1,24,999');
    expect(visible).toContain('Launched Feb 2026');
    expect(visible).toContain('Our score: 8.8 out of 10, Excellent');
    expect(visible).toContain('5 reader ratings');
    expect(html).toContain('href="#reader-reviews"');
    expect(visible).toContain('200MP camera');
    const bubbles = /<ul aria-label="Rear cameras"[^>]*>([\s\S]*?)<\/ul>/.exec(html)?.[1] ?? '';
    expect(bubbles.match(/<li\b/g)).toHaveLength(4);
    expect(text(bubbles)).toBe('200 MP Wide 12 MP Ultra-wide 10 MP Telephoto 3x 10 MP Periscope 10x');
  });

  it('never calls an announced phone launched: hero, quick answers and cards agree on one clock', () => {
    const visible = text(
      [
        render(React.createElement(PhoneHero, { phone: ANNOUNCED, now: NOW })),
        render(React.createElement(QuickAnswers, { name: ANNOUNCED.name, answers: answersFor(ANNOUNCED) })),
        render(React.createElement(RelatedPhones, { phones: [ANNOUNCED], now: NOW })),
      ].join(''),
    );
    expect(visible.match(/Launching Feb 2027/g)).toHaveLength(2);
    expect(visible).toContain('When will the Acme Nova 5 Ultra launch?');
    expect(visible).toContain('It is set to launch on February 25, 2027.');
    expect(visible).toContain('The Acme Nova 5 Ultra is priced at ₹1,24,999 in India');
    expect(visible).not.toMatch(/launched/i);
  });

  it('labels a card by its launch date and the clock it is given', () => {
    const card = (launchDate: string | null): string =>
      text(render(React.createElement(PhoneCard, { phone: { ...PHONE, launchDate }, now: NOW })));
    expect(card('2027-02-25T00:00:00.000Z')).toContain('Launching Feb 2027');
    expect(card('2026-02-01T00:00:00.000Z')).toContain('Launched Feb 2026');
    expect(card(null)).not.toMatch(/Launch/);
  });

  it('renders key specs with count-ups for plain numbers only', () => {
    const html = render(React.createElement(KeySpecs, { phone: PHONE }));
    expect(html).toContain('data-reveal-stagger');
    expect(html).toContain('data-countup="5000"');
    expect(html).toContain('data-countup="6.8"');
    expect(html.match(/data-countup=/g)).toHaveLength(4);
    expect(text(html)).toContain('Test Chip 3');
  });

  it('counts a two-decimal screen size up to its exact value', () => {
    const phone = { ...PHONE, specs: { ...PHONE.specs, display: { sizeInches: 6.82 } } };
    const html = render(React.createElement(KeySpecs, { phone }));
    expect(html).toMatch(/data-countup="6.82" data-countup-decimals="2"[^>]*>6\.82</);
  });

  it('lists launch prices and sponsored store links, cheapest first', () => {
    const html = render(React.createElement(PricesSection, { phone: PHONE }));
    const visible = text(html);
    expect(html.match(/rel="sponsored nofollow noopener"/g)).toHaveLength(2);
    expect(html.match(/target="_blank"/g)).toHaveLength(2);
    expect(html.indexOf('Shop A')).toBeLessThan(html.indexOf('Shop B'));
    expect(visible).toContain('12 GB + 256 GB ₹1,24,999');
    expect(visible).toContain('Prices checked on December 1, 2026');
    expect(visible).toContain('(opens in a new tab)');
  });

  it('shows no price for an Amazon link, says "Check price on Amazon" and carries the Associates disclosure', () => {
    const amazon: StoreLink = {
      store: 'Amazon',
      url: 'https://www.amazon.in/dp/B0BT9CXXXX?tag=myblog-21',
      price: 99999,
    };
    const html = render(
      React.createElement(PricesSection, { phone: { ...PHONE, stores: [amazon, PHONE.stores[1] as StoreLink] } }),
    );
    const visible = text(html);
    expect(html).toContain('href="https://www.amazon.in/dp/B0BT9CXXXX?tag=myblog-21"');
    expect(visible).toContain('Amazon Check price on Amazon');
    expect(visible).not.toContain('₹99,999');
    expect(visible).toContain(
      'As an Amazon Associate we earn from qualifying purchases. Other store links may earn us a commission too.',
    );

    // Amazon alone: no prices were "found", and only the Associates line.
    const alone = text(
      render(React.createElement(PricesSection, { phone: { ...PHONE, variants: [], stores: [amazon] } })),
    );
    expect(alone).toContain('Where to buy it.');
    expect(alone).not.toContain('prices we found');
    expect(alone).toContain('As an Amazon Associate we earn from qualifying purchases.');
    expect(alone).not.toContain('Other store links');
  });

  it('puts a "Check price on Amazon" button in the hero only when an Amazon link exists', () => {
    expect(hero()).not.toContain('Check price on Amazon');
    const html = render(
      React.createElement(PhoneHero, {
        phone: { ...PHONE, stores: [{ store: 'Amazon', url: 'https://www.amazon.in/dp/B0BT9CXXXX?tag=myblog-21' }] },
        now: NOW,
      }),
    );
    expect(html).toMatch(
      /<a href="https:\/\/www\.amazon\.in\/dp\/B0BT9CXXXX\?tag=myblog-21" target="_blank" rel="sponsored nofollow noopener"[^>]*>Check price on Amazon/,
    );
  });

  it('backs the month in the title with a visible date, with or without store links', () => {
    const phones: PhoneDetail[] = [
      PHONE,
      // Launch prices, no stores: the title still names the month.
      { ...PHONE, stores: [] },
      // A store price only.
      {
        ...PHONE,
        variants: [{ ramGb: 12, storageGb: 256 }],
        stores: [PHONE.stores[1] as StoreLink],
        priceFrom: 119999,
      },
      // No prices at all.
      { ...PHONE, variants: [{ ramGb: 12, storageGb: 256 }], stores: [], priceFrom: null },
    ];
    for (const phone of phones) {
      const visible = text(render(React.createElement(PricesSection, { phone })));
      if (phoneTitle(phone).includes('(Dec 2026)')) {
        expect(visible, phone.stores.length ? 'with stores' : 'without stores').toContain(
          `Prices checked on ${formatLongDate(phone.priceUpdatedAt as string)}`,
        );
      }
    }
    const visible = text(render(React.createElement(PricesSection, { phone: { ...PHONE, stores: [] } })));
    expect(visible).toContain('Check the store you prefer for today’s price. Prices checked on December 1, 2026');
    const unchecked = { ...PHONE, stores: [], priceUpdatedAt: null };
    expect(phoneTitle(unchecked)).not.toMatch(/\(\w{3} \d{4}\)/);
    expect(text(render(React.createElement(PricesSection, { phone: unchecked })))).not.toContain('Prices checked on');
  });

  it('renders every spec group as a labelled table with row headers', () => {
    const groups = buildSpecTable({
      specs: PHONE.specs,
      variants: PHONE.variants,
      colors: PHONE.colors,
      launchDate: PHONE.launchDate,
    });
    const html = render(React.createElement(SpecsSection, { name: PHONE.name, groups }));
    const rows = groups.reduce((count, group) => count + group.rows.length, 0);
    expect(html.match(/<table\b/g)).toHaveLength(groups.length);
    expect(html.match(/<th role="rowheader" scope="row"/g)).toHaveLength(rows);
    expect(html.match(/data-reveal="true"/g)).toHaveLength(groups.length);
    for (const group of groups) expect(html).toContain(`aria-labelledby="specs-${group.id}"`);
  });

  it('draws the review at its final state, with visible pros and cons and a nested body', () => {
    const html = render(React.createElement(ReviewSection, { phone: PHONE }));
    const visible = text(html);
    expect(html).toMatch(/<circle data-draw="true"[^>]*pathLength="1"[^>]*stroke-dashoffset="0.12"/);
    expect(html).toContain('style="transform:scaleX(0.9);transform-origin:left"');
    expect(visible).toContain('Pros First pro Second pro');
    expect(visible).toContain('Cons Only con');
    expect(html).toContain('<h3 id="camera">Camera</h3>');
    expect(html).toContain('class="prose prose-lg max-w-none prose-blog"');
    expect(visible).toContain(`By ${siteConfig.name}`);
    expect(visible).toContain('Published November 1, 2026');
    expect(visible).toContain('Updated December 1, 2026');
  });

  it('opens only the first quick answer', () => {
    const answers = answersFor(PHONE);
    const html = render(React.createElement(QuickAnswers, { name: PHONE.name, answers }));
    expect(answers.length).toBeGreaterThan(1);
    expect(html.match(/<details\b/g)).toHaveLength(answers.length);
    expect(html.match(/<details open=""/g)).toHaveLength(1);
  });

  it('marks the first section current before the page scrolls', () => {
    const items = sectionNavItems({ specs: true, review: true, questions: true });
    const html = render(React.createElement(SectionNav, { label: PHONE.model, items }));
    expect(html).toContain('aria-label="On this page"');
    expect(html.match(/aria-current="true"/g)).toHaveLength(1);
    expect(html).toMatch(/href="#overview" aria-current="true"/);
  });
});

/*
 * The sticky header and section nav cover the top of a phone page. These
 * check the offsets that keep anchor targets and focused controls out from
 * under them; the browser tests (tests/e2e/phones.spec.ts) check the result.
 */
describe('focus and the sticky bars', () => {
  const REM = 16;
  const parse = (path: string): Root => postcss.parse(source(path));
  /** The first value of `property` in a rule with a matching selector, in px. */
  const px = (root: Root, property: string, match: (selector: string) => boolean): number => {
    let value = Number.NaN;
    root.walkRules((rule) => {
      if (!Number.isNaN(value) || !rule.selectors.some(match)) return;
      rule.walkDecls(property, (decl) => {
        value = Number.parseFloat(decl.value) * (decl.value.endsWith('rem') ? REM : 1);
      });
    });
    return value;
  };

  const pageCss = parse('components/phones/page/page.css');
  /** html's scroll-padding-top (globals.css): it clears the header only. */
  const padding = px(parse('app/globals.css'), 'scroll-padding-top', (selector) => selector === 'html');
  /** PublicHeader (h-16 and a 1px border) and, under it, SectionNav (sticky at top-16, h-11 and a 1px border). */
  const BARS = 64 + 44 + 1;
  /** The focus ring: a 3px outline, 2px outside the control (globals.css). */
  const RING = 3 + 2;
  /** SectionNav's LINE: a section is current once its top has passed it. */
  const LINE = Number(/const LINE = (\d+);/.exec(source('components/phones/page/SectionNav.tsx'))?.[1]);
  /** The section nav as it sticks under the header (top-16). */
  const STUCK = { top: 64, bottom: BARS };

  it('scrolls a focused control the stuck nav covers just clear of it, focus ring included', () => {
    expect(FOCUS_CLEARANCE).toBeGreaterThan(RING);
    // Under the nav, or partly: the control's top moves to the bar's bottom plus the clearance.
    expect(focusOverlap(STUCK, 64, { top: 88, bottom: 108 })).toBe(BARS + FOCUS_CLEARANCE - 88);
    expect(focusOverlap(STUCK, 64, { top: 40, bottom: 80 })).toBe(BARS + FOCUS_CLEARANCE - 40);
    expect(focusOverlap(STUCK, 64, { top: BARS + 2, bottom: 140 })).toBe(FOCUS_CLEARANCE - 2);
    // Clear already, or below the window: the browser's own focus scroll is enough.
    expect(focusOverlap(STUCK, 64, { top: BARS + FOCUS_CLEARANCE, bottom: 160 })).toBe(0);
    expect(focusOverlap(STUCK, 64, { top: 2000, bottom: 2040 })).toBe(0);
  });

  it('leaves focus alone where the nav covers nothing', () => {
    // Not stuck yet: the nav sits in the page above every section it links to.
    expect(focusOverlap({ top: 300, bottom: 345 }, 64, { top: 88, bottom: 108 })).toBe(0);
    // Wholly above the nav: the header's own links, or a control above the window, which the
    // browser centres because it lies inside html's scroll-padding.
    expect(padding).toBeGreaterThan(STUCK.top);
    expect(focusOverlap(STUCK, 64, { top: 16, bottom: 48 })).toBe(0);
    expect(focusOverlap(STUCK, 64, { top: -10, bottom: 10 })).toBe(0);
  });

  it('still lands anchor jumps below the bars and no lower than the reading line', () => {
    const margin = px(pageCss, 'scroll-margin-top', (selector) => selector.endsWith('section[id]'));
    expect(padding + margin).toBeGreaterThan(BARS);
    expect(padding + margin).toBeLessThanOrEqual(LINE);
  });
});

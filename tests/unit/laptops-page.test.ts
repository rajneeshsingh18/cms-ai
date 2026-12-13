import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import LaptopCard from '@/components/LaptopCard';
import LaptopIllustration from '@/components/LaptopIllustration';
import DesignSection from '@/components/laptops/page/DesignSection';
import LaptopHero from '@/components/laptops/page/LaptopHero';
import LaptopKeySpecs from '@/components/laptops/page/LaptopKeySpecs';
import RelatedLaptops from '@/components/laptops/page/RelatedLaptops';
import { figureBubbles, laptopDesignFacts, portRows } from '@/components/laptops/page/helpers';
import PricesSection from '@/components/phones/page/PricesSection';
import QuickAnswers from '@/components/phones/page/QuickAnswers';
import ReviewSection from '@/components/phones/page/ReviewSection';
import SpecsSection from '@/components/phones/page/SpecsSection';
import { hasReview, sectionNavItems } from '@/components/phones/page/helpers';
import { buildLaptopSpecTable, laptopQuickAnswers, laptopSubScoreList, laptopVariantLabel } from '@/lib/laptops/format';
import type { LaptopDetail, LaptopSpecs } from '@/lib/laptops/types';

// LaptopCard's link prefetches through the App Router, which is not mounted here; a plain link renders the same text.
vi.mock('@/components/HoverPrefetchLink', async () => {
  const { createElement } = await import('react');
  return {
    default: ({ href, className, children }: { href: string; className?: string; children?: React.ReactNode }) =>
      createElement('a', { href, className }, children),
  };
});

const SPECS: LaptopSpecs = {
  processor: { name: 'Intel Core Ultra 7 155H', cores: '16 cores, 22 threads' },
  graphics: { name: 'Intel Arc Graphics' },
  memory: { ramUpgradeable: false, maxRamGb: 32 },
  display: { sizeInches: 14, type: 'OLED', resolution: '2880 × 1800', refreshRate: 120 },
  battery: { capacityWh: 75, chargerW: 65, claimedHours: 15 },
  ports: { usbC: '2 × Thunderbolt 4', usbA: '1 × USB-A 3.2 Gen 1', hdmi: 'HDMI 2.1', headphoneJack: true },
  build: {
    widthMm: 312.4,
    depthMm: 220.1,
    thicknessMm: 14.9,
    weightKg: 1.28,
    materials: 'Aluminium lid and base',
    formFactor: 'Clamshell',
  },
  software: { os: 'Windows 11 Home' },
};

/** A made-up laptop with every field filled in. */
const LAPTOP: LaptopDetail = {
  id: 'laptop-1',
  slug: 'acme-airbook-14',
  brand: 'Acme',
  brandSlug: 'acme',
  model: 'AirBook 14',
  name: 'Acme AirBook 14',
  tagline: 'A test laptop with every field filled in',
  imageUrl: null,
  imageAlt: null,
  palette: 'lilac',
  score: 8.6,
  priceFrom: 129990,
  launchDate: '2024-01-15T00:00:00.000Z',
  publishedAt: '2026-11-01T10:00:00.000Z',
  updatedAt: '2026-12-01T10:00:00.000Z',
  keyLine: 'Core Ultra 7 155H · 14" OLED · 75 Wh · 1.28 kg',
  colorHex: '#2b3a55',
  sizeInches: 14,
  headline: null,
  specs: SPECS,
  variants: [
    { processor: 'Core Ultra 7 155H', ramGb: 16, storageGb: 1024, price: 129990 },
    { processor: 'Core Ultra 9 185H', ramGb: 32, storageGb: 1024, price: 149990 },
  ],
  colors: [{ name: 'Ponder Blue', hex: '#2b3a55' }],
  stores: [{ store: 'Shop A', url: 'https://shop-a.example/p', price: 124990 }],
  priceUpdatedAt: '2026-12-01T00:00:00.000Z',
  subScores: { keyboard: 8, battery: 8.9 },
  verdict: 'A test verdict.',
  pros: ['First pro', 'Second pro'],
  cons: ['Only con'],
  reviewHtml: '<h2 id="display">Display</h2><p>Body text.</p>',
  reviewer: null,
  metaTitle: null,
  metaDescription: null,
  ogImageUrl: null,
  noindex: false,
  published: true,
  createdAt: '2026-10-01T10:00:00.000Z',
  readerReviews: { stats: { count: 2, average: 4.5, distribution: [0, 0, 0, 1, 1] }, latest: [] },
};

/** The page's clock, as page.tsx passes it down. */
const NOW = Date.parse('2026-12-10T00:00:00Z');

describe('figure bubbles', () => {
  it('shows the screen first, then battery, weight and the largest RAM, and marks the first primary', () => {
    const bubbles = figureBubbles(SPECS, LAPTOP.variants);
    expect(bubbles.map((b) => [b.figure, b.unit, b.label])).toEqual([
      ['14', '"', 'display'],
      ['75', 'Wh', 'battery'],
      ['1.28', 'kg', 'weight'],
      ['32', 'GB', 'RAM, up to'],
    ]);
    expect(bubbles.map((b) => b.primary)).toEqual([true, false, false, false]);
  });

  it('skips figures the admin did not enter and says "RAM" for one configuration', () => {
    expect(figureBubbles({ battery: { capacityWh: 50 } }, [{ ramGb: 8, storageGb: 256 }])).toEqual([
      { key: 'battery', figure: '50', unit: 'Wh', label: 'battery', primary: true },
      { key: 'ram', figure: '8', unit: 'GB', label: 'RAM', primary: false },
    ]);
    expect(figureBubbles({}, [])).toEqual([]);
  });
});

describe('design facts and ports', () => {
  it('words the build facts as the spec table does', () => {
    expect(laptopDesignFacts(SPECS).map((row) => row.label)).toEqual([
      'Dimensions',
      'Weight',
      'Materials',
      'Form factor',
    ]);
    expect(laptopDesignFacts({}).length).toBe(0);
  });

  it('lists the ports in spec-sheet order with the jack as yes/no', () => {
    expect(portRows(SPECS)).toEqual([
      { label: 'USB-C', value: '2 × Thunderbolt 4' },
      { label: 'USB-A', value: '1 × USB-A 3.2 Gen 1' },
      { label: 'HDMI', value: 'HDMI 2.1' },
      { label: '3.5 mm jack', value: 'Yes' },
    ]);
    expect(portRows({})).toEqual([]);
  });
});

describe('page markup', () => {
  beforeAll(() => {
    (globalThis as { React?: typeof React }).React = React;
  });

  const render = (element: React.ReactElement): string => renderToStaticMarkup(element);
  /** Visible text with tags as word breaks. */
  const text = (html: string): string =>
    html
      .replace(/<[^>]+>/g, ' ')
      .replace(/&quot;/g, '"')
      .replace(/\s+/g, ' ')
      .trim();
  const hero = (laptop: LaptopDetail = LAPTOP): string => render(React.createElement(LaptopHero, { laptop, now: NOW }));

  it('renders the poster with one h1 that reads as the full name, on the laptop palette', () => {
    const html = hero();
    expect(html.match(/<h1\b/g)).toHaveLength(1);
    expect(text(/<h1\b[^>]*>([\s\S]*?)<\/h1>/.exec(html)?.[1] ?? '')).toBe('Acme AirBook 14');
    expect(html).toContain('id="overview"');
    expect(html).toContain('--pl-paper');
    expect(html).not.toMatch(/data-(reveal|draw|grow|countup)/);
  });

  it('shows price, launch, score, reader rating, the auto headline and a bubble per key figure', () => {
    const html = hero();
    const visible = text(html);
    expect(visible).toContain('Launch price From ₹1,29,990');
    expect(visible).toContain('Launched Jan 2024');
    expect(visible).toContain('Our score: 8.6 out of 10, Excellent');
    expect(visible).toContain('2 reader ratings');
    expect(html).toContain('href="#reader-reviews"');
    expect(visible).toContain('120Hz OLED');
    const bubbles = /<ul aria-label="Key figures"[^>]*>([\s\S]*?)<\/ul>/.exec(html)?.[1] ?? '';
    expect(bubbles.match(/<li\b/g)).toHaveLength(4);
    expect(text(bubbles)).toBe('14 " display 75 Wh battery 1.28 kg weight 32 GB RAM, up to');
    // The drawn laptop, not a phone: a lid, a keyboard path and no camera lenses.
    expect(html).toContain('<svg');
    expect(html).not.toContain('Rear cameras');
  });

  it('never calls an announced laptop launched', () => {
    const announced = { ...LAPTOP, launchDate: '2027-02-25T00:00:00.000Z' };
    const answers = laptopQuickAnswers({
      name: announced.name,
      brand: announced.brand,
      specs: announced.specs,
      variants: announced.variants,
      priceFrom: announced.priceFrom,
      launchDate: announced.launchDate,
      now: NOW,
    });
    const visible = text(
      [
        hero(announced),
        render(React.createElement(QuickAnswers, { name: announced.name, answers })),
        render(React.createElement(RelatedLaptops, { laptops: [announced], now: NOW })),
      ].join(''),
    );
    expect(visible.match(/Launching Feb 2027/g)).toHaveLength(2);
    expect(visible).toContain('When will the Acme AirBook 14 launch?');
    expect(visible).not.toMatch(/launched/i);
  });

  it('renders key specs with count-ups for plain numbers only', () => {
    const html = render(React.createElement(LaptopKeySpecs, { laptop: LAPTOP }));
    expect(html).toContain('data-reveal-stagger');
    expect(html).toContain('data-countup="14"');
    expect(html).toContain('data-countup="75"');
    expect(html).toContain('data-countup="1.28"');
    expect(html.match(/data-countup=/g)).toHaveLength(3);
    expect(text(html)).toContain('Core Ultra 7 155H');
    expect(text(html)).toContain('Arc Graphics');
    expect(render(React.createElement(LaptopKeySpecs, { laptop: { ...LAPTOP, specs: {}, variants: [] } }))).toBe('');
  });

  it('renders the design section with the profile drawing, the facts, the colours and the ports', () => {
    const html = render(React.createElement(DesignSection, { laptop: LAPTOP }));
    const visible = text(html);
    expect(visible).toContain('Design and ports');
    expect(html).toContain('aria-label="Acme AirBook 14 in profile, drawn as a generic laptop"');
    expect(visible).toContain('312.4 × 220.1 × 14.9 mm');
    expect(visible).toContain('1.28 kg');
    expect(visible).toContain('Ponder Blue');
    expect(visible).toContain('USB-C 2 × Thunderbolt 4');
    expect(visible).toContain('3.5 mm jack Yes');
    expect(render(React.createElement(DesignSection, { laptop: { ...LAPTOP, specs: {}, colors: [] } }))).toBe('');
  });

  it('shows configurations with their chip in the prices table, under the laptop heading', () => {
    const html = render(
      React.createElement(PricesSection, {
        phone: LAPTOP,
        variantLabel: laptopVariantLabel,
        variantHeading: 'Configuration',
      }),
    );
    const visible = text(html);
    expect(visible).toContain('Configuration Launch price');
    expect(visible).toContain('Core Ultra 7 155H · 16 GB + 1 TB ₹1,29,990');
    expect(visible).toContain('Core Ultra 9 185H · 32 GB + 1 TB ₹1,49,990');
    expect(visible).toContain('Shop A ₹1,24,990');
    expect(visible).toContain('Prices checked on December 1, 2026');
  });

  it('shows the laptop sub-scores (keyboard, not camera) in the review section', () => {
    const html = render(
      React.createElement(ReviewSection, { phone: LAPTOP, subScores: laptopSubScoreList(LAPTOP.subScores) }),
    );
    const visible = text(html);
    expect(visible).toContain('Our AirBook 14 review');
    expect(visible).toContain('Keyboard and trackpad');
    expect(visible).toContain('8.0 out of 10');
    expect(visible).not.toContain('Camera');
    expect(html).toContain('<h3 id="display">Display</h3>');
    expect(hasReview({ ...LAPTOP, subScores: {} })).toBe(true);
  });

  it('renders the laptop spec table through the shared section', () => {
    const groups = buildLaptopSpecTable({
      specs: LAPTOP.specs,
      variants: LAPTOP.variants,
      colors: LAPTOP.colors,
      launchDate: LAPTOP.launchDate,
    });
    const html = render(React.createElement(SpecsSection, { name: LAPTOP.name, groups }));
    expect(html).toContain('id="specs-processor"');
    expect(html).toContain('id="specs-ports"');
    expect(text(html)).toContain('Everything we have on the Acme AirBook 14');
    expect(sectionNavItems({ specs: true, review: true, questions: true }).map((item) => item.id)).toEqual([
      'overview',
      'prices',
      'specs',
      'review',
      'reader-reviews',
      'questions',
    ]);
  });

  it('renders cards that link to the laptop page and say when it launched', () => {
    const html = render(React.createElement(LaptopCard, { laptop: LAPTOP, now: NOW }));
    expect(html).toContain('href="/laptops/acme-airbook-14"');
    const visible = text(html);
    expect(visible).toContain('Launched Jan 2024');
    expect(visible).toContain('Acme AirBook 14');
    expect(visible).toContain('From ₹1,29,990');
    expect(visible).toContain('Our score: 8.6 out of 10');
    expect(html).not.toContain('<article');
    const related = render(React.createElement(RelatedLaptops, { laptops: [LAPTOP], now: NOW }));
    expect(text(related)).toContain('Similar laptops');
    expect(related).toContain('href="/laptops"');
  });
});

describe('LaptopIllustration', () => {
  beforeAll(() => {
    (globalThis as { React?: typeof React }).React = React;
  });
  const render = (element: React.ReactElement): string => renderToStaticMarkup(element);

  it('draws a 4:3 front view, decorative unless given a title, in the body colour', () => {
    const html = render(React.createElement(LaptopIllustration, { colorHex: '#2b3a55' }));
    expect(html).toContain('viewBox="0 0 400 300"');
    expect(html).toContain('aria-hidden="true"');
    expect(html).toContain('#2b3a55');
    // Lid, hinge, deck and one keyboard path: no lenses, no brand marks.
    expect(html).toContain('<polygon');
    expect(html.match(/<path/g)?.length ?? 0).toBeGreaterThanOrEqual(3);
    expect(html).not.toContain('<text');
    const named = render(React.createElement(LaptopIllustration, { title: 'A laptop' }));
    expect(named).toContain('role="img"');
    expect(named).toContain('aria-label="A laptop"');
  });

  it('draws the profile with the lid leaning away from the keyboard and falls back to a neutral colour', () => {
    const html = render(React.createElement(LaptopIllustration, { view: 'side', colorHex: 'not-a-colour' }));
    expect(html).toContain('rotate(20 300 240)');
    expect(html).toContain('#3a3f46');
    expect(html).not.toContain('<polygon');
  });
});

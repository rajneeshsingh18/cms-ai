import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import LaptopStory from '@/components/laptops/story/LaptopStory';
import {
  MIN_STORY_CHAPTERS,
  laptopStoryChapters,
  laptopStoryHeading,
  laptopStoryIntro,
  type StoryLaptop,
} from '@/components/laptops/story/chapters';
import {
  DEVICE_BOX,
  GPU_CENTRE,
  LAPTOP_INSET,
  LAPTOP_ORIGIN,
  batteryMark,
  chipMark,
  diagonalMark,
  dimensionMarks,
  gpuMark,
} from '@/components/laptops/story/geometry';
import { BATTERY_CENTRE, CHIP_CENTRE, LAPTOP_VIEW, SCREEN } from '@/lib/laptops/art';
import type { LaptopDetail } from '@/lib/laptops/types';

/** The seeded Zenbook (prisma/seed-laptops.ts). */
const ZENBOOK: StoryLaptop = {
  brand: 'ASUS',
  specs: {
    processor: {
      name: 'Intel Core Ultra 7 155H',
      cores: '16 cores (6P + 8E + 2 LPE), 22 threads',
      boostGhz: 4.8,
      npuTops: 11,
    },
    graphics: { name: 'Intel Arc Graphics' },
    display: {
      sizeInches: 14,
      type: 'OLED',
      resolution: '2880 × 1800',
      refreshRate: 120,
      peakBrightness: 600,
      aspectRatio: '16:10',
      colorGamut: '100% DCI-P3',
      touch: true,
    },
    battery: { capacityWh: 75, chargerW: 65, claimedHours: 15, fastCharge: '60% in 49 minutes', usbCCharging: true },
    build: {
      widthMm: 312.4,
      depthMm: 220.1,
      thicknessMm: 14.9,
      weightKg: 1.28,
      materials: 'Aluminium lid and base',
      formFactor: 'Clamshell',
      durability: 'MIL-STD-810H',
    },
  },
  variants: [
    { processor: 'Core Ultra 7 155H', ramGb: 16, storageGb: 1024, price: 129990 },
    { processor: 'Core Ultra 9 185H', ramGb: 32, storageGb: 1024, price: 149990 },
  ],
  colors: [
    { name: 'Ponder Blue', hex: '#2b3a55' },
    { name: 'Foggy Silver', hex: '#c7cacf' },
  ],
  imageUrl: null,
};

/** The seeded Legion: a discrete GPU with memory. */
const LEGION: StoryLaptop = {
  brand: 'Lenovo',
  specs: {
    processor: { name: 'Intel Core i7-14650HX' },
    graphics: { name: 'NVIDIA GeForce RTX 4060 Laptop GPU', memoryGb: 8, tgpW: 140 },
    display: { sizeInches: 16, refreshRate: 165 },
    battery: { capacityWh: 80, chargerW: 230 },
    build: { weightKg: 2.4, thicknessMm: 25.2 },
  },
  variants: [],
  colors: [],
  imageUrl: null,
};

describe('laptopStoryChapters', () => {
  const chapters = laptopStoryChapters(ZENBOOK);
  const chapter = (id: string): (typeof chapters)[number] =>
    chapters.find((c) => c.id === id) as (typeof chapters)[number];

  it('tells five chapters in reading order from a full spec sheet', () => {
    expect(chapters.map((c) => c.id)).toEqual(['display', 'processor', 'graphics', 'battery', 'design']);
    expect(chapters.map((c) => c.kicker)).toEqual(['Display', 'Processor', 'Graphics', 'Battery', 'Design']);
  });

  it('measures the screen corner to corner with the size and refresh rate as the stat', () => {
    const display = chapter('display');
    expect(display.title).toBe('OLED, 2880 × 1800');
    expect(display.stat.parts.map((p) => [p.text, p.unit, p.decimals])).toEqual([
      ['14', '"', 0],
      ['120', 'Hz', 0],
    ]);
    expect(display.stat.label).toBe('14-inch screen, up to 120 Hz');
    expect(display.facts).toEqual([
      { label: 'Pixel density', value: '243 ppi' },
      { label: 'Peak brightness', value: '600 nits' },
      { label: 'Colour gamut', value: '100% DCI-P3' },
      { label: 'Aspect ratio', value: '16:10' },
      { label: 'Touchscreen', value: 'Yes' },
    ]);
    expect(display.plate).toEqual({ view: 'front', rotate: 0, scale: 1, x: 0, y: 0 });
    expect(display.mark).toEqual({ kind: 'diagonal', label: '14"' });
  });

  it('zooms on the deck for the processor and graphics, with the memory under the processor', () => {
    const processor = chapter('processor');
    expect(processor.stat.parts).toEqual([{ value: null, decimals: 0, text: 'Core Ultra 7 155H', unit: '' }]);
    expect(processor.stat.label).toBe('Processor: Intel Core Ultra 7 155H');
    expect(processor.title).toBe('16 cores (6P + 8E + 2 LPE), 22 threads');
    expect(processor.facts).toEqual([
      { label: 'Boost clock', value: '4.8 GHz' },
      { label: 'NPU', value: '11 TOPS' },
      { label: 'RAM', value: '16 / 32 GB' },
      { label: 'Storage', value: '1 TB' },
    ]);
    expect(processor.plate).toMatchObject({ view: 'front', scale: 1.18 });
    expect(processor.mark).toEqual({ kind: 'chip' });

    const graphics = chapter('graphics');
    expect(graphics.title).toBe('Integrated graphics');
    expect(graphics.stat.parts[0]?.text).toBe('Arc Graphics');
    expect(graphics.mark).toEqual({ kind: 'gpu' });
    const legion = laptopStoryChapters(LEGION).find((c) => c.id === 'graphics');
    expect(legion?.title).toBe('8 GB of video memory');
    expect(legion?.facts).toEqual([{ label: 'Graphics power', value: '140 W' }]);
  });

  it("quotes the maker's battery claim as the title and the capacity as the stat", () => {
    const battery = chapter('battery');
    expect(battery.title).toBe('Up to 15 hours, ASUS says');
    expect(battery.stat.parts).toEqual([{ value: 75, decimals: 0, text: '75', unit: 'Wh' }]);
    expect(battery.stat.label).toBe('75 Wh battery');
    expect(battery.facts).toEqual([
      { label: 'Charger', value: '65 W' },
      { label: 'Fast charging', value: '60% in 49 minutes' },
      { label: 'USB-C charging', value: 'Yes' },
    ]);
    expect(battery.mark).toEqual({ kind: 'battery' });
    const legion = laptopStoryChapters(LEGION).find((c) => c.id === 'battery');
    expect(legion?.title).toBe('230 W charger');
  });

  it('turns to the profile for the design chapter and draws thickness and depth', () => {
    const design = chapter('design');
    expect(design.stat.parts.map((p) => [p.text, p.unit, p.decimals])).toEqual([
      ['1.28', 'kg', 2],
      ['14.9', 'mm', 1],
    ]);
    expect(design.stat.label).toBe('1.28 kilograms, 14.9 mm thick');
    expect(design.title).toBe('Aluminium lid and base');
    expect(design.facts).toEqual([
      { label: 'Dimensions', value: '312.4 × 220.1 × 14.9 mm' },
      { label: 'Form factor', value: 'Clamshell' },
      { label: 'Durability', value: 'MIL-STD-810H' },
      { label: 'Colours', value: 'Ponder Blue, Foggy Silver' },
    ]);
    expect(design.plate).toEqual({ view: 'side', rotate: 0, scale: 0.96, x: 0, y: 0 });
    expect(design.mark).toEqual({ kind: 'dimensions', thickness: '14.9 mm', depth: '220.1 mm' });
  });

  it('tells no story with fewer than two chapters, and shows a photo without marks or zooms', () => {
    expect(MIN_STORY_CHAPTERS).toBe(2);
    expect(laptopStoryChapters({ ...ZENBOOK, specs: {}, variants: [] })).toEqual([]);
    expect(laptopStoryChapters({ ...ZENBOOK, specs: { display: { sizeInches: 14 } } })).toEqual([]);
    const photo = laptopStoryChapters({ ...ZENBOOK, imageUrl: 'https://res.cloudinary.com/demo/image/upload/l.jpg' });
    expect(photo.every((c) => c.mark === null && c.plate.view === 'photo')).toBe(true);
  });

  it('writes the heading and intro from the chapters', () => {
    expect(laptopStoryHeading('Dell XPS 13')).toBe('Dell XPS 13 in numbers');
    expect(laptopStoryIntro(chapters)).toBe(
      'Display, processor, graphics, battery and design: what the spec sheet says, one chapter at a time.',
    );
  });
});

describe('story geometry', () => {
  it('places the 400 × 300 drawing inside the 480 × 380 box', () => {
    expect(DEVICE_BOX).toEqual({ width: 480, height: 380 });
    expect(LAPTOP_ORIGIN).toEqual({ x: 40, y: 40 });
    expect(LAPTOP_INSET.left).toBeCloseTo(8.3333, 3);
    expect(LAPTOP_INSET.top).toBeCloseTo(10.5263, 3);
    expect(LAPTOP_INSET.width).toBeCloseTo(83.3333, 3);
    expect(LAPTOP_INSET.height).toBeCloseTo(78.9474, 3);
    expect(LAPTOP_VIEW).toEqual({ width: 400, height: 300 });
  });

  it('draws the diagonal inside the screen and the chips and battery where the drawing puts them', () => {
    const { line, label } = diagonalMark();
    expect(line).toBe('M100 70L380 224');
    expect(label).toEqual({ x: 240, y: 147 });
    // Inside the display, in box units.
    expect(label.x).toBeGreaterThan(SCREEN.x + LAPTOP_ORIGIN.x);
    expect(label.x).toBeLessThan(SCREEN.x + SCREEN.width + LAPTOP_ORIGIN.x);

    const chip = chipMark();
    expect(chip.outer.x + chip.outer.width / 2).toBe(CHIP_CENTRE.x + LAPTOP_ORIGIN.x);
    expect(chip.outer.y + chip.outer.height / 2).toBe(CHIP_CENTRE.y + LAPTOP_ORIGIN.y);
    expect(chip.pins.match(/M/g)).toHaveLength(16);
    expect(gpuMark().outer.width).toBe(34);
    expect(gpuMark().outer.x + 17).toBe(GPU_CENTRE.x + LAPTOP_ORIGIN.x);

    const battery = batteryMark();
    expect(battery.cells).toHaveLength(4);
    expect(battery.body.x + battery.body.width / 2).toBe(BATTERY_CENTRE.x + LAPTOP_ORIGIN.x);
    expect(battery.terminal.x).toBe(battery.body.x + battery.body.width);
  });

  it('measures the profile: thickness beside the base, depth under it', () => {
    const { thickness, depth } = dimensionMarks();
    expect(thickness.line).toBe('M66 276V302');
    expect(thickness.label).toEqual({ x: 50, y: 289 });
    expect(depth.line).toBe('M80 324H350');
    expect(depth.label).toEqual({ x: 215, y: 344 });
  });
});

describe('LaptopStory markup', () => {
  beforeAll(() => {
    (globalThis as { React?: typeof React }).React = React;
  });
  const laptop = (overrides: Partial<LaptopDetail> = {}): LaptopDetail =>
    ({
      ...ZENBOOK,
      id: 'l1',
      slug: 'asus-zenbook-14',
      brandSlug: 'asus',
      model: 'Zenbook 14 OLED',
      name: 'ASUS Zenbook 14 OLED',
      tagline: null,
      imageAlt: null,
      palette: 'lilac',
      score: null,
      priceFrom: 129990,
      launchDate: null,
      publishedAt: null,
      updatedAt: '2026-12-01T00:00:00.000Z',
      keyLine: '',
      colorHex: '#2b3a55',
      sizeInches: 14,
      headline: null,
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
      createdAt: '2026-11-01T00:00:00.000Z',
      readerReviews: { stats: { count: 0, average: 0, distribution: [0, 0, 0, 0, 0] }, latest: [] },
      ...overrides,
    }) as LaptopDetail;
  const render = (detail: LaptopDetail): string =>
    renderToStaticMarkup(React.createElement(LaptopStory, { laptop: detail }));

  it('renders the laptop story with a front and a side face, one chapter per area and the marks', () => {
    const html = render(laptop());
    expect(html).toContain('class="story story-laptop"');
    expect(html).toContain('data-story-face="front"');
    expect(html).toContain('data-story-face="side"');
    expect(html).not.toContain('data-story-face="back"');
    expect(html.match(/data-story-chapter="/g)).toHaveLength(5);
    expect(html).toContain('data-story-chapter="design" data-story-view="side"');
    expect(html.match(/data-story-mark="/g)).toHaveLength(5);
    expect(html).toContain('viewBox="0 0 480 380"');
    expect(html).toContain('ASUS Zenbook 14 OLED in numbers');
    expect(html).toContain('data-countup="75"');
    expect(html).toContain('>14.9 mm</text>');
  });

  it('renders nothing without a story and a photo face without marks', () => {
    expect(render(laptop({ specs: {}, variants: [] }))).toBe('');
    const html = render(laptop({ imageUrl: 'https://res.cloudinary.com/demo/image/upload/l.jpg' }));
    expect(html).toContain('data-story-face="photo"');
    expect(html).not.toContain('data-story-mark');
  });
});

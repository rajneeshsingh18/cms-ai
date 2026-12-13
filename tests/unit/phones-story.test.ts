import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import {
  COUNTUP,
  DRAW,
  GROW,
  REVEAL,
  STORY_DIM,
  introPlate,
  isBelowViewport,
  plateFromData,
  railProgress,
  readingLine,
  revealStartLine,
  storyCenters,
  storyHalfWindow,
  storyTime,
} from '@/components/phones/motion/timing';
import {
  INCH_MARK,
  MIN_STORY_CHAPTERS,
  chapterNumber,
  countupDecimals,
  storyChapters,
  storyHeading,
  storyIntro,
  type StoryChapter,
  type StoryPhone,
} from '@/components/phones/story/chapters';
import {
  DEVICE_BOX,
  PHONE_INSET,
  PHONE_ORIGIN,
  batteryMark,
  cameraZoom,
  chipMark,
  diagonalMark,
  dimensionMarks,
  drawnLensCount,
  lensCentres,
} from '@/components/phones/story/geometry';
import { formatCountup } from '@/components/phones/motion/Countup';
import PhoneStory from '@/components/phones/story/PhoneStory';
import { LENS_SLOTS, MAX_LENSES } from '@/lib/phones/art';
import { formatMeasure, formatNumber, ipRating } from '@/lib/phones/format';
import type { PhoneDetail, PhoneSpecs } from '@/lib/phones/types';

/** The seeded Galaxy S23 Ultra (prisma/seed-phones.ts). */
const ULTRA_SPECS: PhoneSpecs = {
  display: {
    sizeInches: 6.8,
    type: 'Dynamic AMOLED 2X',
    resolution: '3088 × 1440',
    refreshRate: 120,
    peakBrightness: 1750,
    protection: 'Corning Gorilla Glass Victus 2',
  },
  performance: {
    chipset: 'Snapdragon 8 Gen 2 for Galaxy',
    cpu: 'Octa-core (1 × 3.36 GHz Cortex-X3, 2 × 2.8 GHz Cortex-A715, 2 × 2.8 GHz Cortex-A710, 3 × 2.0 GHz Cortex-A510)',
    gpu: 'Adreno 740',
    process: '4 nm',
  },
  cameras: [
    { role: 'main', megapixels: 200, aperture: 'f/1.7', features: 'OIS, laser AF' },
    { role: 'ultrawide', megapixels: 12, aperture: 'f/2.2' },
    { role: 'telephoto', megapixels: 10, aperture: 'f/2.4', zoom: '3x', features: 'OIS' },
    { role: 'periscope', megapixels: 10, aperture: 'f/4.9', zoom: '10x', features: 'OIS' },
    { role: 'front', megapixels: 12, aperture: 'f/2.2' },
  ],
  video: { rear: '8K at 30 fps, 4K at 60 fps', front: '4K at 60 fps' },
  battery: { capacityMah: 5000, wiredW: 45, wirelessW: 15, reverseW: 4.5 },
  build: {
    heightMm: 163.4,
    widthMm: 78.1,
    thicknessMm: 8.9,
    weightG: 234,
    materials: 'Gorilla Glass Victus 2 front and back, aluminium frame',
    ipRating: 'IP68',
  },
};

const ULTRA: StoryPhone = {
  specs: ULTRA_SPECS,
  variants: [
    { ramGb: 12, storageGb: 256, price: 124999 },
    { ramGb: 12, storageGb: 512, price: 134999 },
    { ramGb: 12, storageGb: 1024, price: 154999 },
  ],
  colors: [
    { name: 'Phantom Black', hex: '#2b2b2e' },
    { name: 'Cream', hex: '#ede6d6' },
    { name: 'Green', hex: '#4f5d4a' },
    { name: 'Lavender', hex: '#cfc3e0' },
  ],
  imageUrl: null,
  rearLensCount: 4,
};

/** The seeded Pixel 9 Pro. */
const PIXEL: StoryPhone = {
  specs: {
    display: { sizeInches: 6.3, type: 'LTPO OLED (Super Actua)', resolution: '2856 × 1280', refreshRate: 120 },
    performance: { chipset: 'Google Tensor G4', gpu: 'Mali-G715', process: '4 nm' },
    cameras: [
      { role: 'main', megapixels: 50, aperture: 'f/1.68', features: 'OIS' },
      { role: 'ultrawide', megapixels: 48, aperture: 'f/1.7' },
      { role: 'telephoto', megapixels: 48, aperture: 'f/2.8', zoom: '5x', features: 'OIS' },
      { role: 'front', megapixels: 42, aperture: 'f/2.2' },
    ],
    battery: { capacityMah: 4700, wiredW: 27, wirelessW: 21 },
    build: { heightMm: 152.8, widthMm: 72, thicknessMm: 8.5, weightG: 199, ipRating: 'IP68' },
  },
  variants: [{ ramGb: 16, storageGb: 256, price: 109999 }],
  colors: [{ name: 'Obsidian', hex: '#2f3133' }],
  imageUrl: null,
  rearLensCount: 3,
};

const bare = (specs: PhoneSpecs, extra: Partial<StoryPhone> = {}): StoryPhone => ({
  specs,
  variants: [],
  colors: [],
  imageUrl: null,
  rearLensCount: (specs.cameras ?? []).filter((c) => c.role !== 'front').length,
  ...extra,
});

/** The seeded OnePlus 13's display and battery, with build numbers that need two decimals. */
const MEASURED: StoryPhone = bare({
  display: { sizeInches: 6.82, type: 'LTPO AMOLED', resolution: '3168 × 1440', refreshRate: 120 },
  battery: { capacityMah: 6000, wiredW: 100, wirelessW: 50 },
  build: { heightMm: 162.93, widthMm: 76.53, thicknessMm: 7.85, weightG: 213, ipRating: 'IP69K' },
});

const byId = (chapters: StoryChapter[], id: StoryChapter['id']): StoryChapter => {
  const chapter = chapters.find((c) => c.id === id);
  if (!chapter) throw new Error(`no ${id} chapter`);
  return chapter;
};

/** Every string a chapter puts on the page. */
const visibleText = (chapter: StoryChapter): string[] => [
  chapter.kicker,
  chapter.title,
  chapter.stat.label,
  ...chapter.stat.parts.map((part) => `${part.text}${part.unit}`),
  ...chapter.facts.flatMap((fact) => [fact.label, fact.value]),
  ...(chapter.mark?.kind === 'diagonal' ? [chapter.mark.label] : []),
  ...(chapter.mark?.kind === 'dimensions' ? [chapter.mark.height ?? '', chapter.mark.width ?? ''] : []),
];

describe('storyChapters', () => {
  const chapters = storyChapters(ULTRA);

  it('tells every area of a full spec sheet, in reading order', () => {
    expect(chapters.map((c) => c.id)).toEqual(['display', 'performance', 'cameras', 'battery', 'design']);
    expect(chapters.map((c) => c.kicker)).toEqual(['Display', 'Performance', 'Cameras', 'Battery', 'Design']);
  });

  it('builds the display chapter from the display fields', () => {
    const display = byId(chapters, 'display');
    expect(display.stat.parts).toEqual([
      { value: 6.8, decimals: 1, text: '6.8', unit: INCH_MARK },
      { value: 120, decimals: 0, text: '120', unit: 'Hz' },
    ]);
    expect(display.stat.label).toBe('6.8-inch screen, up to 120 Hz');
    expect(display.title).toBe('Dynamic AMOLED 2X, 3088 × 1440');
    expect(display.facts).toEqual([
      { label: 'Pixel density', value: '501 ppi' },
      { label: 'Peak brightness', value: '1,750 nits' },
      { label: 'Protection', value: 'Corning Gorilla Glass Victus 2' },
    ]);
    expect(display.plate).toEqual({ view: 'front', rotate: 0, scale: 1, x: 0, y: 0 });
    expect(display.mark).toEqual({ kind: 'diagonal', label: '6.8"' });
  });

  it('shows the chipset as text, with the process, CPU, GPU and memory as facts', () => {
    const performance = byId(chapters, 'performance');
    expect(performance.stat.parts).toEqual([
      { value: null, decimals: 0, text: 'Snapdragon 8 Gen 2 for Galaxy', unit: '' },
    ]);
    expect(performance.stat.label).toBe('Chipset: Snapdragon 8 Gen 2 for Galaxy');
    expect(performance.title).toBe('Built on a 4 nm process');
    expect(performance.facts).toEqual([
      { label: 'CPU', value: ULTRA_SPECS.performance?.cpu },
      { label: 'GPU', value: 'Adreno 740' },
      { label: 'RAM', value: '12 GB' },
      { label: 'Storage', value: '256 GB / 512 GB / 1 TB' },
    ]);
    expect(performance.mark).toEqual({ kind: 'chip' });
  });

  it('leads the camera chapter with the main camera and lists every camera', () => {
    const cameras = byId(chapters, 'cameras');
    expect(cameras.stat.parts).toEqual([{ value: 200, decimals: 0, text: '200', unit: 'MP' }]);
    expect(cameras.stat.label).toBe('200 MP main camera');
    expect(cameras.title).toBe('4 rear cameras and a 12 MP front camera');
    expect(cameras.facts).toEqual([
      { label: 'Wide', value: '200 MP, f/1.7, OIS, laser AF' },
      { label: 'Ultra-wide', value: '12 MP, f/2.2' },
      { label: 'Telephoto 3x', value: '10 MP, f/2.4, OIS' },
      { label: 'Periscope telephoto 10x', value: '10 MP, f/4.9, OIS' },
      { label: 'Front', value: '12 MP, f/2.2' },
      { label: 'Rear video', value: '8K at 30 fps, 4K at 60 fps' },
      { label: 'Front video', value: '4K at 60 fps' },
    ]);
    expect(cameras.plate.view).toBe('back');
    expect(cameras.plate.scale).toBeGreaterThan(1);
    expect(cameras.mark).toEqual({ kind: 'lenses', count: 4 });
  });

  it('puts capacity first and charging in the title', () => {
    const battery = byId(chapters, 'battery');
    expect(battery.stat.parts).toEqual([{ value: 5000, decimals: 0, text: '5,000', unit: 'mAh' }]);
    expect(battery.stat.label).toBe('5,000 mAh battery');
    expect(battery.title).toBe('45 W wired and 15 W wireless charging');
    expect(battery.facts).toEqual([{ label: 'Reverse wireless', value: '4.5 W' }]);
  });

  it('builds the design chapter from the build fields and colour names', () => {
    const design = byId(chapters, 'design');
    expect(design.stat.parts).toEqual([
      { value: 234, decimals: 0, text: '234', unit: 'g' },
      { value: 8.9, decimals: 1, text: '8.9', unit: 'mm' },
    ]);
    expect(design.stat.label).toBe('234 grams, 8.9 mm thick');
    expect(design.title).toBe('IP68 dust and water resistance');
    expect(design.facts).toEqual([
      { label: 'Dimensions', value: '163.4 × 78.1 × 8.9 mm' },
      { label: 'Materials', value: 'Gorilla Glass Victus 2 front and back, aluminium frame' },
      { label: 'Colours', value: 'Phantom Black, Cream, Green, Lavender' },
    ]);
    expect(design.plate.view).toBe('back');
    expect(design.mark).toEqual({ kind: 'dimensions', height: '163.4 mm', width: '78.1 mm' });
  });

  it('works for another seeded phone', () => {
    const pixel = storyChapters(PIXEL);
    expect(pixel).toHaveLength(5);
    expect(byId(pixel, 'display').stat.parts[0]).toMatchObject({ value: 6.3, decimals: 1, text: '6.3' });
    expect(byId(pixel, 'cameras').title).toBe('3 rear cameras and a 42 MP front camera');
    expect(byId(pixel, 'cameras').mark).toEqual({ kind: 'lenses', count: 3 });
    expect(byId(pixel, 'battery').title).toBe('27 W wired and 21 W wireless charging');
    expect(byId(pixel, 'performance').facts).toEqual([
      { label: 'GPU', value: 'Mali-G715' },
      { label: 'RAM', value: '16 GB' },
      { label: 'Storage', value: '256 GB' },
    ]);
    expect(byId(pixel, 'design').facts).toEqual([
      { label: 'Dimensions', value: '152.8 × 72 × 8.5 mm' },
      { label: 'Colour', value: 'Obsidian' },
    ]);
  });

  it('formats every number exactly as the server-rendered Countup does', () => {
    for (const chapter of [...chapters, ...storyChapters(PIXEL), ...storyChapters(MEASURED)]) {
      for (const part of chapter.stat.parts) {
        if (part.value === null) continue;
        expect(formatCountup(part.value, part.decimals)).toBe(part.text);
        // Screen size and thickness print as the spec table's measurements, the rest as its numbers.
        const measure = part.unit === INCH_MARK || part.unit === 'mm';
        expect(part.text).toBe(measure ? formatMeasure(part.value) : formatNumber(part.value));
      }
    }
  });

  it('keeps two decimals for screen size and dimensions', () => {
    const measured = storyChapters(MEASURED);
    const display = byId(measured, 'display');
    expect(display.stat.parts).toEqual([
      { value: 6.82, decimals: 2, text: '6.82', unit: INCH_MARK },
      { value: 120, decimals: 0, text: '120', unit: 'Hz' },
    ]);
    expect(display.stat.label).toBe('6.82-inch screen, up to 120 Hz');
    expect(display.mark).toEqual({ kind: 'diagonal', label: '6.82"' });
    // Computed from the same 6.82 inches.
    expect(display.facts).toEqual([{ label: 'Pixel density', value: '510 ppi' }]);

    const design = byId(measured, 'design');
    expect(design.stat.parts).toEqual([
      { value: 213, decimals: 0, text: '213', unit: 'g' },
      { value: 7.85, decimals: 2, text: '7.85', unit: 'mm' },
    ]);
    expect(design.stat.label).toBe('213 grams, 7.85 mm thick');
    expect(design.facts).toEqual([{ label: 'Dimensions', value: '162.93 × 76.53 × 7.85 mm' }]);
    expect(design.mark).toEqual({ kind: 'dimensions', height: '162.93 mm', width: '76.53 mm' });
  });

  it('only uses words from the spec sheet or fixed labels, never praise', () => {
    const praise =
      /\b(fast|faster|powerful|stunning|best|great|amazing|smooth|brilliant|premium|incredible|long-lasting|all-day|flagship|blazing|gorgeous)\b/i;
    for (const chapter of [...chapters, ...storyChapters(PIXEL), ...storyChapters(MEASURED)]) {
      for (const text of visibleText(chapter)) expect(text).not.toMatch(praise);
    }
  });

  it('reads what an IP code rates from its digits', () => {
    const ipProtection = (text: string): { dust: boolean; water: boolean } | null => {
      const rating = ipRating(text);
      return rating && { dust: rating.dust, water: rating.water };
    };
    expect(ipProtection('IP68')).toEqual({ dust: true, water: true });
    expect(ipProtection('IP69K')).toEqual({ dust: true, water: true });
    expect(ipProtection(' ip 67 ')).toEqual({ dust: true, water: true });
    expect(ipProtection('IP68/IP69')).toEqual({ dust: true, water: true });
    // X: not tested. A 4 only keeps out solids over 1 mm.
    expect(ipProtection('IPX8')).toEqual({ dust: false, water: true });
    expect(ipProtection('IP48')).toEqual({ dust: false, water: true });
    expect(ipProtection('IP5X')).toEqual({ dust: true, water: false });
    expect(ipProtection('IP6X')).toEqual({ dust: true, water: false });
    expect(ipProtection('IP40')).toEqual({ dust: false, water: false });
    for (const text of ['Not rated', 'NA', 'Water resistant (IP68)', 'IP', 'IP680', 'IP7X']) {
      expect(ipProtection(text)).toBeNull();
    }
    // The code alone, however it is written.
    expect(ipRating(' ip 67 ')?.code).toBe('IP67');
    expect(ipRating('IP-68')?.code).toBe('IP68');
    expect(ipRating('ip69k')?.code).toBe('IP69K');
    expect(ipRating('IP68 water resistant')?.code).toBe('IP68');
  });

  it('claims dust or water resistance only when the IP code rates it', () => {
    const design = (build: NonNullable<PhoneSpecs['build']>): StoryChapter | undefined =>
      storyChapters(bare({ display: { sizeInches: 6.1 }, battery: { capacityMah: 4000 }, build })).find(
        (c) => c.id === 'design',
      );

    // Beside the weight, the code leads the title.
    expect(design({ weightG: 190, ipRating: 'IP68' })?.title).toBe('IP68 dust and water resistance');
    expect(design({ weightG: 253, ipRating: 'IPX8' })?.title).toBe('IPX8 water resistance');
    expect(design({ weightG: 239, ipRating: 'IP48' })?.title).toBe('IP48 water resistance');
    expect(design({ weightG: 190, ipRating: 'IP6X' })?.title).toBe('IP6X dust resistance');
    expect(design({ weightG: 190, ipRating: 'IP40' })?.title).toBe('IP40 rating');
    // Only the code reaches the title; a hyphenated code still counts.
    expect(design({ weightG: 190, ipRating: 'IP68 water resistant' })?.title).toBe('IP68 dust and water resistance');
    expect(design({ weightG: 190, ipRating: 'IP-68' })?.title).toBe('IP68 dust and water resistance');

    // As the stat, the title words it without the code.
    const ipx8 = design({ ipRating: 'IPX8' });
    expect(ipx8?.stat).toEqual({ parts: [{ value: null, decimals: 0, text: 'IPX8', unit: '' }], label: 'IPX8 rating' });
    expect(ipx8?.title).toBe('Water resistance');
    expect(design({ ipRating: 'IP5X' })?.title).toBe('Dust resistance');
    expect(design({ ipRating: 'IP40' })?.title).toBe('IP rating');
    expect(design({ ipRating: 'IP68 (1.5 m, 30 min)' })?.stat.label).toBe('IP68 rating');

    // Text that is not an IP code is never a title, a stat or a claim.
    const notRated = design({ weightG: 190, materials: 'Glass back', ipRating: 'Not rated' });
    expect(notRated?.title).toBe('Glass back');
    expect(notRated ? visibleText(notRated).join(' | ') : '').not.toMatch(/Not rated|resistance/);
    expect(design({ ipRating: 'Not rated' })).toBeUndefined();
  });

  it('skips chapters without their headline data', () => {
    const phone = bare({
      display: { type: 'OLED' },
      performance: { cpu: 'Octa-core' },
      cameras: [{ role: 'main', megapixels: 0 }],
      battery: { capacityMah: 5000 },
      build: { materials: 'Plastic' },
      software: { os: 'Android 15' },
    });
    expect(storyChapters(phone)).toEqual([]);

    const two = storyChapters(bare({ display: { sizeInches: 6.1 }, battery: { capacityMah: 3900, wiredW: 25 } }));
    expect(two.map((c) => c.id)).toEqual(['display', 'battery']);
    expect(byId(two, 'display').title).toBe('Screen size');
    expect(byId(two, 'battery').title).toBe('25 W wired charging');
  });

  it('returns nothing with fewer than two chapters', () => {
    expect(MIN_STORY_CHAPTERS).toBe(2);
    expect(storyChapters(bare({ display: { sizeInches: 6.1, refreshRate: 120 } }))).toEqual([]);
    expect(storyChapters(bare({}))).toEqual([]);
  });

  it('handles partial sections', () => {
    const phone = bare({
      display: { refreshRate: 144, resolution: '2400 × 1080' },
      cameras: [{ role: 'front', megapixels: 32 }],
      battery: { wiredW: 67, wirelessW: 10 },
      build: { ipRating: 'IP54' },
    });
    const chapters = storyChapters(phone);
    expect(chapters.map((c) => c.id)).toEqual(['display', 'cameras', 'battery', 'design']);

    const display = byId(chapters, 'display');
    expect(display.stat.parts).toEqual([{ value: 144, decimals: 0, text: '144', unit: 'Hz' }]);
    expect(display.stat.label).toBe('Up to 144 Hz');
    expect(display.title).toBe('2400 × 1080 resolution');
    expect(display.facts).toEqual([]);
    expect(display.mark).toBeNull();

    const cameras = byId(chapters, 'cameras');
    expect(cameras.stat.label).toBe('32 MP front camera');
    expect(cameras.title).toBe('One front camera');
    expect(cameras.plate.view).toBe('front');
    expect(cameras.mark).toBeNull();

    const battery = byId(chapters, 'battery');
    expect(battery.stat.parts).toEqual([{ value: 67, decimals: 0, text: '67', unit: 'W' }]);
    expect(battery.title).toBe('Wired charging');
    expect(battery.facts).toEqual([{ label: 'Wireless charging', value: '10 W' }]);

    const design = byId(chapters, 'design');
    expect(design.stat.parts).toEqual([{ value: null, decimals: 0, text: 'IP54', unit: '' }]);
    expect(design.title).toBe('Dust and water resistance');
    expect(design.mark).toBeNull();
  });

  it('calls the lead camera "main" only when the admin marked it so', () => {
    const chapters = storyChapters(
      bare({
        display: { sizeInches: 6.1 },
        cameras: [
          { role: 'ultrawide', megapixels: 12 },
          { role: 'macro', megapixels: 0 },
        ],
      }),
    );
    const cameras = byId(chapters, 'cameras');
    expect(cameras.stat.label).toBe('12 MP rear camera');
    expect(cameras.title).toBe('One rear camera');
    expect(cameras.facts).toEqual([{ label: 'Ultra-wide', value: '12 MP' }]);
  });

  it('ignores blank text and non-positive numbers', () => {
    const chapters = storyChapters(
      bare({
        display: { sizeInches: 6.5, refreshRate: 0, type: '  ', peakBrightness: -1 },
        performance: { chipset: '  ' },
        battery: { capacityMah: 4000, wiredW: Number.NaN },
      }),
    );
    expect(chapters.map((c) => c.id)).toEqual(['display', 'battery']);
    expect(byId(chapters, 'display').stat.parts).toHaveLength(1);
    expect(byId(chapters, 'display').facts).toEqual([]);
    expect(byId(chapters, 'battery').title).toBe('Battery capacity');
  });

  it('uses the photo without marks or a camera zoom when there is one', () => {
    const chapters = storyChapters({ ...ULTRA, imageUrl: 'https://res.cloudinary.com/demo/image/upload/phone.png' });
    expect(chapters).toHaveLength(5);
    for (const chapter of chapters) {
      expect(chapter.plate.view).toBe('photo');
      expect(chapter.plate.x).toBe(0);
      expect(chapter.plate.y).toBe(0);
      expect(chapter.mark).toBeNull();
    }
  });

  it('gives each count-up as many decimals as its text shows', () => {
    expect(countupDecimals('6.82')).toBe(2);
    expect(countupDecimals('6.8')).toBe(1);
    expect(countupDecimals('4.5')).toBe(1);
    expect(countupDecimals('120')).toBe(0);
    expect(countupDecimals('5,000')).toBe(0);
    expect(countupDecimals('1,24,999.5')).toBe(1);
    // Rounding can drop decimals: the count-up must land on the same text.
    for (const [value, format] of [
      [6.96, formatNumber],
      [6.999, formatMeasure],
      [6.799, formatMeasure],
      [6.825, formatMeasure],
      [7.85, formatMeasure],
      [164.36, formatMeasure],
    ] as const) {
      const text = format(value);
      expect(formatCountup(value, countupDecimals(text))).toBe(text);
    }
  });
});

describe('story copy', () => {
  it('builds the heading and intro from the name and chapters', () => {
    expect(storyHeading('Samsung Galaxy S23 Ultra')).toBe('Samsung Galaxy S23 Ultra in numbers');
    expect(storyIntro(storyChapters(ULTRA))).toBe(
      'Display, performance, cameras, battery and design: what the spec sheet says, one chapter at a time.',
    );
    expect(storyIntro([{ kicker: 'Display' }, { kicker: 'Battery' }])).toBe(
      'Display and battery: what the spec sheet says, one chapter at a time.',
    );
  });

  it('numbers chapters with two digits', () => {
    expect(chapterNumber(0)).toBe('01');
    expect(chapterNumber(9)).toBe('10');
  });
});

describe('plate geometry', () => {
  it('matches the CSS that positions the illustration', () => {
    expect(PHONE_INSET.left).toBeCloseTo(18.75, 4);
    expect(PHONE_INSET.top).toBeCloseTo(4.1667, 4);
    expect(PHONE_INSET.width).toBeCloseTo(62.5, 4);
    expect(PHONE_INSET.height).toBeCloseTo(83.3333, 4);
    expect(DEVICE_BOX.width / DEVICE_BOX.height).toBeCloseTo(2 / 3, 6);
  });

  it('draws as many lenses as PhoneIllustration does', () => {
    expect(drawnLensCount(-1)).toBe(0);
    expect(drawnLensCount(2.6)).toBe(3);
    expect(drawnLensCount(9)).toBe(5);
    expect(drawnLensCount(Number.NaN)).toBe(0);
    expect(lensCentres(2)).toEqual([
      { x: 52 + PHONE_ORIGIN.x, y: 54 + PHONE_ORIGIN.y },
      { x: 52 + PHONE_ORIGIN.x, y: 96 + PHONE_ORIGIN.y },
    ]);
    expect(lensCentres(0)).toEqual([]);
    // The same slots the illustration draws, moved into the device box.
    expect(lensCentres(MAX_LENSES)).toEqual(
      LENS_SLOTS.map(([x, y]) => ({ x: x + PHONE_ORIGIN.x, y: y + PHONE_ORIGIN.y })),
    );
  });

  it('zooms so the camera module lands on the target', () => {
    const target = { x: 160, y: 196 };
    for (const count of [1, 2, 3, 4, 5]) {
      const zoom = cameraZoom(count, { target });
      const lenses = lensCentres(count);
      const cx = lenses.reduce((s, p) => s + p.x, 0) / lenses.length - DEVICE_BOX.width / 2;
      const cy = lenses.reduce((s, p) => s + p.y, 0) / lenses.length - DEVICE_BOX.height / 2;
      const a = (zoom.rotate * Math.PI) / 180;
      // GSAP: translate(x%, y%) rotate() scale() about the box centre.
      const x =
        DEVICE_BOX.width / 2 + (zoom.x / 100) * DEVICE_BOX.width + zoom.scale * (cx * Math.cos(a) - cy * Math.sin(a));
      const y =
        DEVICE_BOX.height / 2 + (zoom.y / 100) * DEVICE_BOX.height + zoom.scale * (cx * Math.sin(a) + cy * Math.cos(a));
      expect(Math.abs(x - target.x)).toBeLessThan(0.5);
      expect(Math.abs(y - target.y)).toBeLessThan(0.5);
    }
    expect(cameraZoom(0)).toEqual({ rotate: 3, scale: 1, x: 0, y: 0 });
  });

  it('keeps every mark inside the drawing box', () => {
    const numbers = (path: string): number[] => (path.match(/-?\d+(\.\d+)?/g) ?? []).map(Number);
    const diagonal = diagonalMark();
    expect(diagonal.line.startsWith('M')).toBe(true);
    expect(diagonal.label.x).toBeCloseTo(DEVICE_BOX.width / 2, 0);
    const { height, width } = dimensionMarks();
    for (const path of [diagonal.line, diagonal.ticks]) {
      for (const n of numbers(path)) {
        expect(n).toBeGreaterThanOrEqual(0);
        expect(n).toBeLessThanOrEqual(DEVICE_BOX.height);
      }
    }
    expect(height.label.x).toBeLessThan(DEVICE_BOX.width);
    expect(width.label.y).toBeLessThan(DEVICE_BOX.height);
    const chip = chipMark();
    const battery = batteryMark();
    // The screen spans x 75–245 and y 31–409 in device units.
    for (const box of [chip.outer, chip.inner, battery.body, battery.terminal, ...battery.cells]) {
      expect(box.x).toBeGreaterThan(75);
      expect(box.x + box.width).toBeLessThan(245);
      expect(box.y).toBeGreaterThan(31);
      expect(box.y + box.height).toBeLessThan(409);
    }
    expect(battery.cells).toHaveLength(4);
    expect(chip.pins.match(/M/g)).toHaveLength(16);
  });
});

describe('motion timing', () => {
  it('keeps the contract durations and distances', () => {
    expect(REVEAL.duration).toBeGreaterThanOrEqual(0.45);
    expect(REVEAL.duration).toBeLessThanOrEqual(0.6);
    expect(REVEAL.rise).toBeGreaterThanOrEqual(10);
    expect(REVEAL.rise).toBeLessThanOrEqual(14);
    expect(REVEAL.stagger).toBe(0.06);
    expect(REVEAL.ease).toBe('power3.out');
    expect(COUNTUP.duration).toBeLessThanOrEqual(1);
    expect(DRAW.duration).toBeLessThanOrEqual(1);
    expect(GROW.duration).toBeLessThanOrEqual(1);
    expect(STORY_DIM).toBeGreaterThanOrEqual(0.5);
  });

  it('starts reveals 12% of the visible area above the bottom edge', () => {
    expect(revealStartLine(844)).toBe(750);
    expect(revealStartLine(1000, 64, 0.12)).toBe(888);
    expect(revealStartLine(40)).toBe(40);
  });

  it('knows what starts below the viewport', () => {
    expect(isBelowViewport(900, 844)).toBe(true);
    expect(isBelowViewport(844, 844)).toBe(true);
    expect(isBelowViewport(843, 844)).toBe(false);
    expect(isBelowViewport(-200, 844)).toBe(false);
  });

  it('puts the reading line 40% down the readable area', () => {
    expect(readingLine(1000, 100)).toBe(460);
    expect(readingLine(844, 0)).toBeCloseTo(337.6, 5);
    expect(readingLine(500, 900)).toBe(500);
  });

  it('keeps each transition window inside the shortest chapter', () => {
    expect(storyHalfWindow(1000, [600, 700])).toBe(120);
    expect(storyHalfWindow(1000, [200, 700])).toBe(60);
    expect(storyHalfWindow(1000, [20])).toBe(16);
    expect(storyHalfWindow(1000, [])).toBe(120);
  });

  it('centres the intro before the list and one transition on each later chapter', () => {
    expect(storyCenters([0, 600, 1300], 120)).toEqual([-120, 600, 1300]);
  });

  it('holds on each chapter and ramps between them', () => {
    const half = 100;
    const centers = storyCenters([0, 600, 1300], half);
    expect(storyTime(-5000, centers, half)).toBe(0);
    expect(storyTime(-200, centers, half)).toBe(0);
    expect(storyTime(-100, centers, half)).toBeCloseTo(0.5, 6);
    expect(storyTime(0, centers, half)).toBe(1);
    expect(storyTime(300, centers, half)).toBe(1);
    expect(storyTime(600, centers, half)).toBeCloseTo(1.5, 6);
    expect(storyTime(700, centers, half)).toBe(2);
    expect(storyTime(1000, centers, half)).toBe(2);
    expect(storyTime(1400, centers, half)).toBe(3);
    expect(storyTime(99999, centers, half)).toBe(3);
  });

  it('never runs backwards or jumps while scrolling down', () => {
    const half = 80;
    const centers = storyCenters([0, 500, 900, 1700], half);
    let previous = storyTime(-1000, centers, half);
    for (let position = -1000; position <= 3000; position += 7) {
      const time = storyTime(position, centers, half);
      expect(time).toBeGreaterThanOrEqual(previous);
      expect(time - previous).toBeLessThanOrEqual(7 / (half * 2) + 1e-9);
      previous = time;
    }
    expect(previous).toBe(centers.length);
  });

  it('fills the rail with the reading position', () => {
    expect(railProgress(-10, 1000)).toBe(0);
    expect(railProgress(250, 1000)).toBe(0.25);
    expect(railProgress(5000, 1000)).toBe(1);
    expect(railProgress(10, 0)).toBe(0);
  });

  it('reads plate poses from data attributes, with safe defaults', () => {
    expect(
      plateFromData({ storyView: 'back', storyRotate: '3', storyScale: '1.45', storyX: '17', storyY: '-32.3' }),
    ).toEqual({ view: 'back', rotate: 3, scale: 1.45, x: 17, y: -32.3 });
    expect(plateFromData({})).toEqual({ view: 'front', rotate: 0, scale: 1, x: 0, y: 0 });
    expect(plateFromData({ storyRotate: 'abc', storyScale: '0', storyX: '' })).toEqual({
      view: 'front',
      rotate: 0,
      scale: 1,
      x: 0,
      y: 0,
    });
  });

  it('starts the intro a little smaller, lower and tilted', () => {
    expect(introPlate({ view: 'front', rotate: 0, scale: 1, x: 0, y: 0 })).toEqual({
      view: 'front',
      rotate: -8,
      scale: 0.9,
      x: 0,
      y: 4,
    });
  });

  it('keeps every chapter pose readable by plateFromData', () => {
    for (const chapter of storyChapters(ULTRA)) {
      const { plate } = chapter;
      const data = {
        storyView: plate.view,
        storyRotate: String(plate.rotate),
        storyScale: String(plate.scale),
        storyX: String(plate.x),
        storyY: String(plate.y),
      };
      expect(plateFromData(data)).toEqual(plate);
    }
  });
});

describe('PhoneStory markup', () => {
  // PhoneStory reads only these fields of PhoneDetail.
  const PHONE = { ...ULTRA, name: 'Samsung Galaxy S23 Ultra', colorHex: '#2b2b2e' } as PhoneDetail;
  const render = (phone: PhoneDetail): string => renderToStaticMarkup(React.createElement(PhoneStory, { phone }));
  let html = '';
  const count = (pattern: RegExp): number => html.match(pattern)?.length ?? 0;

  beforeAll(() => {
    // Vitest compiles TSX with the classic runtime, which needs a global React (as in phones-page.test.ts).
    (globalThis as { React?: typeof React }).React = React;
    html = render(PHONE);
  });

  it('renders one labelled section with a heading per chapter', () => {
    expect(html).toMatch(/^<section id="spec-story" aria-labelledby="spec-story-heading" data-story="[^"]*"/);
    expect(html).toContain('<h2 id="spec-story-heading"');
    expect(html).toContain('Samsung Galaxy S23 Ultra in numbers');
    expect(count(/<h2\b/g)).toBe(1);
    expect(count(/<h3\b/g)).toBe(5);
    expect(html).toContain('<span class="sr-only">: </span>');
  });

  it('marks up everything the motion runtime looks for', () => {
    for (const attribute of ['data-story-plate', 'data-story-device', 'data-story-chapters', 'data-story-rail']) {
      expect(count(new RegExp(`${attribute}=`, 'g'))).toBe(1);
    }
    expect(count(/data-story-chapter="/g)).toBe(5);
    expect(count(/data-story-stat=/g)).toBe(5);
    expect(count(/data-story-tick=/g)).toBe(5);
    expect(count(/data-story-mark="/g)).toBe(5);
    expect(count(/data-story-face="front"/g)).toBe(1);
    expect(count(/data-story-face="back"/g)).toBe(1);
    // Every drawable group starts fully drawn, for the static layout.
    expect(count(/<g data-story-draw="[^"]*" stroke-dasharray="1 1.1" stroke-dashoffset="0"/g)).toBeGreaterThanOrEqual(
      5,
    );
    const cameras = /<li data-story-chapter="cameras"[^>]*>/.exec(html)?.[0] ?? '';
    const pose = storyChapters(ULTRA).find((c) => c.id === 'cameras')?.plate;
    expect(cameras).toContain('data-story-view="back"');
    expect(cameras).toContain(`data-story-scale="${pose?.scale}"`);
  });

  it('renders the final numbers on the server, spoken once', () => {
    expect(html).toContain('data-countup="5000"');
    expect(html).toContain('>5,000<');
    expect(html).toContain('<span class="sr-only">5,000 mAh battery</span>');
    // The visual parts row (and the Countup's own screen-reader copy inside it) is hidden.
    expect(html).toMatch(/<span aria-hidden="true" class="flex flex-wrap[^"]*">/);
  });

  it('counts measurements to the decimals they show', () => {
    const measured = render({ ...MEASURED, name: 'OnePlus 13', colorHex: '#1f2a44' } as PhoneDetail);
    expect(measured).toContain('data-countup="6.82" data-countup-decimals="2" class="tabular-nums">6.82<');
    expect(measured).toContain('data-countup="7.85" data-countup-decimals="2" class="tabular-nums">7.85<');
    expect(measured).toContain('data-countup="120" data-countup-decimals="0" class="tabular-nums">120<');
    expect(measured).toContain('<span class="sr-only">6.82-inch screen, up to 120 Hz</span>');
    expect(measured).toContain('162.93 × 76.53 × 7.85 mm');
  });

  it('hides the decorative plate from assistive technology', () => {
    expect(html).toMatch(/<div aria-hidden="true" data-story-plate="[^"]*" class="story-plate">/);
    expect(html).not.toMatch(/<svg[^>]*role="img"/);
  });

  it('shows only spec values in the facts', () => {
    expect(html).toContain('<dt class="text-sm font-semibold text-steel">Pixel density</dt>');
    expect(html).toContain('501 ppi');
    expect(html).toContain('163.4 × 78.1 × 8.9 mm');
  });

  it('renders nothing with fewer than two chapters', () => {
    expect(render({ ...PHONE, specs: { display: { sizeInches: 6.1 } } })).toBe('');
  });

  it('uses the photo, without overlays, when there is one', () => {
    const photo = render({ ...PHONE, imageUrl: 'https://res.cloudinary.com/demo/image/upload/v1/phone.png' });
    expect(photo).toContain('data-story-face="photo"');
    expect(photo).toMatch(/<img alt=""/);
    expect(photo).not.toContain('data-story-face="back"');
    expect(photo).not.toContain('data-story-mark');
    expect(photo).toContain('data-story-view="photo"');
  });
});

import { describe, expect, it } from 'vitest';
import {
  autoHeadline,
  buildSpecTable,
  formatInr,
  formatMeasure,
  formatScore,
  formatStorage,
  isUpcoming,
  keyLine,
  keySpecs,
  launchVerb,
  lowestPrice,
  phoneDescription,
  phoneName,
  phoneSlug,
  phoneTitle,
  pixelDensity,
  priceRange,
  quickAnswers,
  readerReviewStats,
  scoreLabel,
  subScoreList,
  toBrandSlug,
  variantLabel,
} from '@/lib/phones/format';
import type { PhoneSpecs, Variant } from '@/lib/phones/types';

/** The clock every date-dependent call gets. */
const NOW = Date.parse('2026-12-10T12:00:00Z');

const ULTRA: PhoneSpecs = {
  display: { sizeInches: 6.8, type: 'Dynamic AMOLED 2X', resolution: '3088 × 1440', refreshRate: 120 },
  performance: { chipset: 'Snapdragon 8 Gen 2', process: '4 nm' },
  cameras: [
    { role: 'main', megapixels: 200, aperture: 'f/1.7', features: 'OIS' },
    { role: 'ultrawide', megapixels: 12 },
    { role: 'telephoto', megapixels: 10, zoom: '3x' },
    { role: 'periscope', megapixels: 10, zoom: '10x' },
    { role: 'front', megapixels: 12 },
  ],
  battery: { capacityMah: 5000, wiredW: 45, wirelessW: 15, reverseW: 4.5 },
  build: { heightMm: 163.4, widthMm: 78.1, thicknessMm: 8.9, weightG: 234, ipRating: 'IP68' },
  software: { os: 'Android 13', updates: '4 Android upgrades' },
  audio: { headphoneJack: false },
  extras: [{ group: 'other', label: 'Stylus', value: 'Built-in S Pen' }],
};

const VARIANTS: Variant[] = [
  { ramGb: 12, storageGb: 256, price: 124999 },
  { ramGb: 12, storageGb: 512, price: 134999 },
  { ramGb: 12, storageGb: 1024, price: 154999 },
];

describe('names and slugs', () => {
  it('joins brand and model without repeating the brand', () => {
    expect(phoneName('Samsung', 'Galaxy S23')).toBe('Samsung Galaxy S23');
    expect(phoneName('Google', 'Google Pixel 9')).toBe('Google Pixel 9');
    expect(phoneName('OnePlus', '13')).toBe('OnePlus 13');
    expect(phoneName('', 'Nothing Phone (3)')).toBe('Nothing Phone (3)');
  });

  it('derives clean slugs', () => {
    expect(phoneSlug('Samsung', 'Galaxy S23 Ultra')).toBe('samsung-galaxy-s23-ultra');
    expect(phoneSlug('Nothing', 'Phone (3a) Pro')).toBe('nothing-phone-3a-pro');
    expect(toBrandSlug('OnePlus')).toBe('oneplus');
  });
});

describe('numbers', () => {
  it('formats rupees with Indian digit grouping', () => {
    expect(formatInr(124999)).toBe('₹1,24,999');
    expect(formatInr(9999)).toBe('₹9,999');
  });

  it('shows storage of 1024 GB and more in TB', () => {
    expect(formatStorage(256)).toBe('256 GB');
    expect(formatStorage(1024)).toBe('1 TB');
    expect(variantLabel({ ramGb: 12, storageGb: 1024 })).toBe('12 GB + 1 TB');
  });

  it('finds the price range and the from-price', () => {
    expect(priceRange(VARIANTS)).toEqual({ min: 124999, max: 154999 });
    expect(priceRange([{ ramGb: 8, storageGb: 128 }])).toBeNull();
    expect(lowestPrice(VARIANTS, [{ store: 'Shop', url: 'https://example.com', price: 99999 }])).toBe(124999);
    expect(lowestPrice([], [{ store: 'Shop', url: 'https://example.com', price: 99999 }])).toBe(99999);
    expect(lowestPrice([], [])).toBeNull();
  });

  it('computes pixel density from either resolution order', () => {
    expect(pixelDensity(6.8, '3088 × 1440')).toBe(501);
    expect(pixelDensity(6.8, '1440x3088')).toBe(501);
    expect(pixelDensity(6.8, 'QHD+')).toBeNull();
    expect(pixelDensity(undefined, '3088 × 1440')).toBeNull();
  });

  it('keeps up to two decimals of a measurement', () => {
    expect(formatMeasure(6.82)).toBe('6.82');
    expect(formatMeasure(7.85)).toBe('7.85');
    expect(formatMeasure(6.8)).toBe('6.8');
    expect(formatMeasure(164)).toBe('164');
  });
});

describe('measurements', () => {
  // Common sizes that one decimal would round: 6.82 → 6.8, 7.85 → 7.9.
  const specs: PhoneSpecs = {
    display: { sizeInches: 6.82, resolution: '3168 × 1440', refreshRate: 120 },
    build: { heightMm: 162.65, widthMm: 76.53, thicknessMm: 7.85 },
  };

  it('shows screen size and dimensions as entered, everywhere', () => {
    expect(keyLine(specs)).toBe('6.82" display');
    expect(keySpecs(specs, [])[0]).toMatchObject({ id: 'display', value: '6.82"' });
    const groups = buildSpecTable({ specs, variants: [], colors: [], launchDate: null });
    const rows = Object.fromEntries(groups.flatMap((g) => g.rows.map((r) => [r.label, r.value])));
    expect(rows['Size']).toBe('6.82 inches');
    expect(rows['Pixel density']).toBe('510 ppi');
    expect(rows['Dimensions']).toBe('162.65 × 76.53 × 7.85 mm');
    const answers = quickAnswers({ name: 'X', specs, variants: [], priceFrom: null, launchDate: null, now: NOW });
    expect(answers.find((a) => a.question === 'How big is the X screen?')?.answer).toBe(
      'It has a 6.82-inch display (3168 × 1440 resolution, up to 120 Hz).',
    );
    expect(phoneDescription({ name: 'X', specs, priceFrom: null, score: null })).toBe(
      'X full specifications. 6.82" display.',
    );
  });
});

describe('derived page content', () => {
  it('picks the most distinctive headline', () => {
    expect(autoHeadline(ULTRA)).toBe('200MP camera');
    expect(autoHeadline({ battery: { capacityMah: 6000 } })).toBe('6,000 mAh battery');
    expect(autoHeadline({ display: { refreshRate: 144 } })).toBe('144Hz display');
    expect(autoHeadline({ performance: { chipset: 'Tensor G4' } })).toBe('Tensor G4');
    expect(autoHeadline({})).toBeNull();
  });

  it('builds the card key line', () => {
    expect(keyLine(ULTRA)).toBe('6.8" display · Snapdragon 8 Gen 2 · 200 MP camera · 5,000 mAh');
    expect(keyLine({})).toBe('');
  });

  it('builds up to six key-spec tiles, skipping missing data', () => {
    const tiles = keySpecs(ULTRA, VARIANTS);
    expect(tiles.map((t) => t.id)).toEqual(['display', 'chipset', 'camera', 'battery', 'memory', 'software']);
    expect(tiles.find((t) => t.id === 'memory')).toMatchObject({ value: '12 GB', detail: '256 GB – 1 TB' });
    expect(tiles.find((t) => t.id === 'camera')).toMatchObject({ value: '200 MP', detail: '4 rear cameras' });
    expect(keySpecs({}, [])).toEqual([]);
  });

  it('groups the full spec table in display order with extras in their group', () => {
    const groups = buildSpecTable({
      specs: ULTRA,
      variants: VARIANTS,
      colors: [{ name: 'Green', hex: '#4f5d4a' }],
      launchDate: '2023-02-01T00:00:00.000Z',
    });
    expect(groups.map((g) => g.id)).toEqual([
      'launch',
      'display',
      'performance',
      'memory',
      'cameras',
      'battery',
      'design',
      'software',
      'audio',
      'other',
    ]);
    const rows = Object.fromEntries(groups.flatMap((g) => g.rows.map((r) => [r.label, r.value])));
    expect(rows['Launch date']).toBe('February 1, 2023');
    expect(rows['Pixel density']).toBe('501 ppi');
    expect(rows['Periscope telephoto 10x']).toBe('10 MP');
    expect(rows['Dimensions']).toBe('163.4 × 78.1 × 8.9 mm');
    expect(rows['Colours']).toBe('Green');
    expect(rows['3.5 mm jack']).toBe('No');
    expect(rows['Stylus']).toBe('Built-in S Pen');
    expect(buildSpecTable({ specs: {}, variants: [], colors: [], launchDate: null })).toEqual([]);
  });
});

describe('scores', () => {
  it('labels and formats scores at their boundaries', () => {
    expect(scoreLabel(9)).toBe('Outstanding');
    expect(scoreLabel(8.9)).toBe('Excellent');
    expect(scoreLabel(5)).toBe('Average');
    expect(scoreLabel(4.9)).toBe('Below average');
    expect(formatScore(8)).toBe('8.0');
  });

  it('lists only the sub-scores that are set, in a fixed order', () => {
    expect(subScoreList({ value: 7, camera: 9.3 })).toEqual([
      { key: 'camera', label: 'Camera', value: 9.3 },
      { key: 'value', label: 'Value', value: 7 },
    ]);
  });

  it('summarises reader ratings and ignores impossible ones', () => {
    expect(
      readerReviewStats([
        { rating: 5, count: 3 },
        { rating: 4, count: 1 },
        { rating: 7, count: 2 },
      ]),
    ).toEqual({ count: 4, average: 4.8, distribution: [0, 0, 0, 1, 3] });
    expect(readerReviewStats([])).toEqual({ count: 0, average: 0, distribution: [0, 0, 0, 0, 0] });
  });
});

describe('titles and descriptions', () => {
  const base = { name: 'Samsung Galaxy S23 Ultra', priceFrom: 124999, priceUpdatedAt: null };

  it('only claims a month when prices were checked that month', () => {
    expect(phoneTitle(base)).toBe('Samsung Galaxy S23 Ultra Price in India, Specs & Review');
    expect(phoneTitle({ ...base, priceUpdatedAt: '2026-12-05T00:00:00.000Z' })).toBe(
      'Samsung Galaxy S23 Ultra Price in India (Dec 2026), Specs & Review',
    );
    expect(phoneTitle({ ...base, priceFrom: null })).toBe('Samsung Galaxy S23 Ultra Specs & Review');
    expect(phoneTitle({ ...base, metaTitle: '  Custom title ' })).toBe('Custom title');
  });

  it('writes a description from the spec sheet within 160 characters', () => {
    const text = phoneDescription({ name: base.name, specs: ULTRA, priceFrom: 124999, score: 8.8 });
    expect(text.length).toBeLessThanOrEqual(160);
    expect(text).toContain('₹1,24,999');
    expect(phoneDescription({ name: base.name, specs: {}, priceFrom: null, score: null })).toBe(
      'Samsung Galaxy S23 Ultra full specifications.',
    );
    expect(phoneDescription({ ...base, specs: ULTRA, score: null, metaDescription: 'Mine.' })).toBe('Mine.');
  });
});

describe('quickAnswers', () => {
  const answers = quickAnswers({
    name: 'Samsung Galaxy S23 Ultra',
    specs: ULTRA,
    variants: VARIANTS,
    priceFrom: 124999,
    launchDate: '2023-02-01T00:00:00.000Z',
    now: NOW,
  });
  const byStart = (start: string): string =>
    answers.find((a) => a.question.startsWith(start))?.answer ?? `missing: ${start}`;

  it('answers only from the data it is given', () => {
    expect(byStart('What is the price')).toBe(
      'The Samsung Galaxy S23 Ultra launched in India at ₹1,24,999 for the 12 GB + 256 GB model. The 12 GB + 1 TB model costs ₹1,54,999.',
    );
    expect(byStart('How big is the Samsung Galaxy S23 Ultra battery')).toBe(
      'It has a 5,000 mAh battery with 45 W wired, 15 W wireless and 4.5 W reverse wireless charging.',
    );
    expect(byStart('How many cameras')).toBe(
      '4 rear cameras: 200 MP wide, 12 MP ultra-wide, 10 MP telephoto 3x and 10 MP periscope telephoto 10x, plus a 12 MP front camera.',
    );
    expect(byStart('Does the')).toBe('No. Use USB-C or Bluetooth headphones instead.');
    expect(byStart('When was')).toBe('It launched on February 1, 2023.');
  });

  it('words the water answer from the IP code, never from free text', () => {
    const waterAnswer = (ipRating: string): string | undefined =>
      quickAnswers({
        name: 'X',
        specs: { build: { ipRating } },
        variants: [],
        priceFrom: null,
        launchDate: null,
        now: NOW,
      }).find((a) => a.question.startsWith('Is the X water resistant'))?.answer;
    expect(waterAnswer('IP68')).toBe('Yes. It is rated IP68 for dust and water resistance.');
    expect(waterAnswer('ip-68 (1.5 m)')).toBe('Yes. It is rated IP68 for dust and water resistance.');
    expect(waterAnswer('IPX8')).toBe('Yes. It is rated IPX8 for water resistance.');
    expect(waterAnswer('IP6X')).toBe('It has no water rating. Its IP6X rating covers dust only.');
    expect(waterAnswer('IP40')).toBe('It has no water rating. Its IP40 rating covers neither dust nor water.');
    expect(waterAnswer('Not rated')).toBeUndefined();
  });

  it("calls an undated phone's price its price, not its launch price", () => {
    const undated = quickAnswers({
      name: 'X',
      specs: {},
      variants: [{ ramGb: 8, storageGb: 128, price: 29999 }],
      priceFrom: 29999,
      launchDate: null,
      now: NOW,
    });
    expect(undated[0]?.answer).toBe('The X is priced at ₹29,999 in India for the 8 GB + 128 GB model.');
  });

  it('never says an announced phone has launched', () => {
    const announced = {
      name: 'Acme Nova 6',
      specs: {},
      variants: VARIANTS,
      priceFrom: 124999,
      launchDate: '2027-02-25T00:00:00.000Z',
    };
    const upcoming = quickAnswers({ ...announced, now: NOW });
    expect(upcoming).toEqual([
      {
        question: 'What is the price of the Acme Nova 6 in India?',
        answer:
          'The Acme Nova 6 is priced at ₹1,24,999 in India for the 12 GB + 256 GB model. The 12 GB + 1 TB model costs ₹1,54,999.',
      },
      { question: 'When will the Acme Nova 6 launch?', answer: 'It is set to launch on February 25, 2027.' },
    ]);
    expect(JSON.stringify(upcoming)).not.toMatch(/launched/i);

    // From the launch date on, the same phone has launched.
    const launchDay = quickAnswers({ ...announced, now: Date.parse('2027-02-25T00:00:00.000Z') });
    expect(launchDay.map((a) => a.question)).toEqual([
      'What is the price of the Acme Nova 6 in India?',
      'When was the Acme Nova 6 launched?',
    ]);
    expect(launchDay[0]?.answer).toMatch(/^The Acme Nova 6 launched in India at ₹1,24,999/);
  });

  it('asks nothing it cannot answer', () => {
    expect(quickAnswers({ name: 'X', specs: {}, variants: [], priceFrom: null, launchDate: null, now: NOW })).toEqual(
      [],
    );
  });
});

describe('launch dates', () => {
  const announced = '2027-02-25T00:00:00.000Z';

  it('treats only a launch date after now as upcoming', () => {
    expect(isUpcoming(announced, NOW)).toBe(true);
    expect(isUpcoming('2023-02-01T00:00:00.000Z', NOW)).toBe(false);
    // The launch day itself counts as launched.
    expect(isUpcoming(announced, Date.parse(announced))).toBe(false);
    expect(isUpcoming(null, NOW)).toBe(false);
  });

  it('says "Launching" for an announced phone and "Launched" after', () => {
    expect(launchVerb(announced, NOW)).toBe('Launching');
    expect(launchVerb('2023-02-01T00:00:00.000Z', NOW)).toBe('Launched');
  });
});

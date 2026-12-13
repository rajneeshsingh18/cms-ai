import { describe, expect, it } from 'vitest';
import {
  laptopInputSchema,
  laptopSlugSchema,
  laptopVariantSchema,
  readStoredLaptopSpecs,
  readStoredLaptopSubScores,
  readStoredLaptopVariants,
} from '@/lib/laptops/schema';
import { phoneInputSchema } from '@/lib/phones/schema';

const firstIssue = (result: {
  success: boolean;
  error?: { issues: { message: string; path: (string | number)[] }[] };
}): { message: string; path: (string | number)[] } | undefined => result.error?.issues[0];

describe('laptopInputSchema', () => {
  it('accepts the two required fields and fills the same safe defaults as phones', () => {
    const data = laptopInputSchema.parse({ brand: ' Dell ', model: 'XPS 13' });
    expect(data).toMatchObject({
      brand: 'Dell',
      model: 'XPS 13',
      published: false,
      noindex: false,
      palette: 'graphite',
      specs: {},
      variants: [],
      colors: [],
      stores: [],
      pros: [],
      cons: [],
      subScores: {},
    });
    expect(data.slug).toBeUndefined();
    // The shared builder gives both kinds the same field set.
    expect(Object.keys(laptopInputSchema.shape).sort()).toEqual(Object.keys(phoneInputSchema.shape).sort());
  });

  it('parses laptop specs, configurations with a chip, and laptop sub-scores', () => {
    const data = laptopInputSchema.parse({
      brand: 'ASUS',
      model: 'Zenbook 14',
      specs: {
        display: { sizeInches: '14', refreshRate: '120', touch: true },
        battery: { capacityWh: '75', chargerW: '' },
        build: { weightKg: '1.28', thicknessMm: '14.9' },
        memory: { ramUpgradeable: false },
      },
      variants: [
        { processor: 'Core Ultra 7 155H', ramGb: 16, storageGb: 1024, price: '1,29,990' },
        { ramGb: 32, storageGb: 2048 },
      ],
      subScores: { keyboard: '8', design: 9 },
    });
    expect(data.specs.display).toEqual({ sizeInches: 14, refreshRate: 120, touch: true });
    expect(data.specs.battery).toEqual({ capacityWh: 75 });
    expect(data.specs.build).toEqual({ weightKg: 1.28, thicknessMm: 14.9 });
    expect(data.specs.memory).toEqual({ ramUpgradeable: false });
    expect(data.variants[0]).toEqual({ processor: 'Core Ultra 7 155H', ramGb: 16, storageGb: 1024, price: 129990 });
    expect(data.variants[1]).toEqual({ ramGb: 32, storageGb: 2048 });
    expect(data.subScores).toEqual({ keyboard: 8, design: 9 });
  });

  it('refuses a phone sub-score key, out-of-range laptop values and bad slugs with fixable messages', () => {
    const base = { brand: 'Dell', model: 'XPS 13' };
    expect(firstIssue(laptopInputSchema.safeParse({ ...base, specs: { display: { sizeInches: 30 } } }))).toMatchObject({
      path: ['specs', 'display', 'sizeInches'],
      message: 'Screen size must be at most 24.',
    });
    expect(firstIssue(laptopInputSchema.safeParse({ ...base, specs: { battery: { capacityWh: 5 } } }))).toMatchObject({
      path: ['specs', 'battery', 'capacityWh'],
    });
    expect(firstIssue(laptopInputSchema.safeParse({ ...base, slug: 'page' }))?.message).toContain('reserved');
    expect(firstIssue(laptopInputSchema.safeParse({ ...base, slug: 'XPS 13' }))?.message).toContain('dell-xps-13');
    // Unknown sub-score keys are dropped, not stored: there is no camera score for a laptop.
    const parsed = laptopInputSchema.parse({ ...base, subScores: { camera: 9, battery: 8 } });
    expect(parsed.subScores).toEqual({ battery: 8 });
    expect(
      firstIssue(laptopInputSchema.safeParse({ ...base, variants: [{ ramGb: 16, storageGb: 512, price: 1.5 }] })),
    ).toMatchObject({ path: ['variants', 0, 'price'], message: 'Enter the price in whole rupees, without paise.' });
  });

  it('refuses extra rows filed under a phone-only section', () => {
    const result = laptopInputSchema.safeParse({
      brand: 'Dell',
      model: 'XPS 13',
      specs: { extras: [{ group: 'cameras', label: 'Webcam', value: '1080p' }] },
    });
    expect(firstIssue(result)).toMatchObject({ path: ['specs', 'extras', 0, 'group'] });
    expect(
      laptopInputSchema.parse({
        brand: 'Dell',
        model: 'XPS 13',
        specs: { extras: [{ group: 'input', label: 'Stylus', value: 'Active pen' }] },
      }).specs.extras,
    ).toEqual([{ group: 'input', label: 'Stylus', value: 'Active pen' }]);
  });

  it('keeps the slug rule shared with phones but names a laptop in the example', () => {
    expect(laptopSlugSchema.safeParse('dell-xps-13').success).toBe(true);
    expect(firstIssue(laptopSlugSchema.safeParse('Dell XPS'))?.message).toBe(
      'Use lowercase letters, numbers and single hyphens, like dell-xps-13.',
    );
  });
});

describe('stored JSON readers', () => {
  it('reads valid sections and drops invalid ones one by one', () => {
    expect(
      readStoredLaptopSpecs({
        display: { sizeInches: 14, type: 'OLED' },
        battery: { capacityWh: 'lots' },
        graphics: { name: 'RTX 4060', memoryGb: 8 },
        cameras: [{ role: 'main', megapixels: 50 }],
      }),
    ).toEqual({ display: { sizeInches: 14, type: 'OLED' }, graphics: { name: 'RTX 4060', memoryGb: 8 } });
    expect(readStoredLaptopSpecs(null)).toEqual({});
    expect(readStoredLaptopSpecs([1, 2])).toEqual({});
  });

  it('reads configurations row by row and sub-scores by the laptop keys', () => {
    expect(
      readStoredLaptopVariants([
        { processor: 'Core i5', ramGb: 16, storageGb: 512, price: 79990 },
        { ramGb: 'sixteen', storageGb: 512 },
        { graphics: 'RTX 4050', ramGb: 16, storageGb: 1024 },
      ]),
    ).toEqual([
      { processor: 'Core i5', ramGb: 16, storageGb: 512, price: 79990 },
      { graphics: 'RTX 4050', ramGb: 16, storageGb: 1024 },
    ]);
    expect(readStoredLaptopSubScores({ keyboard: 7.5, camera: 9, value: 11 })).toEqual({});
    expect(readStoredLaptopSubScores({ keyboard: 7.5, camera: 9 })).toEqual({ keyboard: 7.5 });
    expect(readStoredLaptopSubScores(undefined)).toEqual({});
  });

  it('accepts a bare configuration without a chip (the variant schema is the phone one plus two text fields)', () => {
    expect(laptopVariantSchema.parse({ ramGb: 8, storageGb: 256 })).toEqual({ ramGb: 8, storageGb: 256 });
    expect(laptopVariantSchema.safeParse({ ramGb: 8, storageGb: 256, processor: 'x'.repeat(81) }).success).toBe(false);
  });
});

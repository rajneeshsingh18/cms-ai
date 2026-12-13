import { describe, expect, it } from 'vitest';
import {
  phoneInputSchema,
  readerReviewInputSchema,
  readStoredSpecs,
  readStoredStores,
  readStoredVariants,
} from '@/lib/phones/schema';

const firstMessage = (result: {
  success: boolean;
  error?: { issues: { message: string; path: (string | number)[] }[] };
}) => result.error?.issues[0];

describe('phoneInputSchema', () => {
  it('accepts the two required fields and fills safe defaults', () => {
    const data = phoneInputSchema.parse({ brand: ' Samsung ', model: 'Galaxy S23' });
    expect(data).toMatchObject({
      brand: 'Samsung',
      model: 'Galaxy S23',
      published: false,
      noindex: false,
      palette: 'graphite',
      specs: {},
      variants: [],
      colors: [],
      stores: [],
      pros: [],
      cons: [],
    });
    expect(data.slug).toBeUndefined();
  });

  it('turns blank strings into undefined and parses form numbers', () => {
    const data = phoneInputSchema.parse({
      brand: 'Samsung',
      model: 'Galaxy S23 Ultra',
      tagline: '   ',
      launchDate: '2023-02-01',
      specs: { display: { sizeInches: '6.8', refreshRate: '' } },
      variants: [{ ramGb: 12, storageGb: 256, price: '1,24,999' }],
      score: 8.76,
      colors: [{ name: 'Green', hex: '#4F5D4A' }],
      pros: ['Great zoom', '  ', 'Bright screen'],
    });
    expect(data.tagline).toBeUndefined();
    expect(data.launchDate).toEqual(new Date('2023-02-01'));
    expect(data.specs.display).toEqual({ sizeInches: 6.8 });
    expect(data.variants[0]?.price).toBe(124999);
    expect(data.score).toBe(8.8);
    expect(data.colors[0]?.hex).toBe('#4f5d4a');
    expect(data.pros).toEqual(['Great zoom', 'Bright screen']);
  });

  it('rejects bad slugs, reserved slugs and out-of-range values with fixable messages', () => {
    const cases: [Record<string, unknown>, string, string][] = [
      [{ slug: 'Galaxy S23' }, 'slug', 'lowercase letters'],
      [{ slug: 'brand' }, 'slug', 'reserved'],
      [{ score: 11 }, 'score', '1 to 10'],
      [{ stores: [{ store: 'Shop', url: 'http://shop.example' }] }, 'stores', 'https://'],
      [{ colors: [{ name: 'Green', hex: 'green' }] }, 'colors', 'Pick a colour'],
      [{ specs: { display: { sizeInches: 'six' } } }, 'specs', 'must be a number'],
      [{ pros: Array.from({ length: 9 }, (_, i) => `Pro ${i}`) }, 'pros', 'at most 8'],
    ];
    for (const [extra, path, message] of cases) {
      const issue = firstMessage(phoneInputSchema.safeParse({ brand: 'Samsung', model: 'Galaxy S23', ...extra }));
      expect(issue?.path[0], JSON.stringify(extra)).toBe(path);
      expect(issue?.message, JSON.stringify(extra)).toContain(message);
    }
  });

  it('takes prices in whole rupees only, as the Int priceFrom column must match the JSON', () => {
    const base = { brand: 'Samsung', model: 'Galaxy S23' };
    const issue = (extra: Record<string, unknown>) => firstMessage(phoneInputSchema.safeParse({ ...base, ...extra }));
    const wholeRupees = 'Enter the price in whole rupees, without paise.';
    expect(issue({ variants: [{ ramGb: 8, storageGb: 256, price: '79,999.50' }] })).toMatchObject({
      path: ['variants', 0, 'price'],
      message: wholeRupees,
    });
    expect(issue({ stores: [{ store: 'Shop', url: 'https://shop.example', price: 79999.5 }] })).toMatchObject({
      path: ['stores', 0, 'price'],
      message: wholeRupees,
    });
    // Zero paise is still a whole number of rupees.
    const data = phoneInputSchema.parse({
      ...base,
      variants: [{ ramGb: 8, storageGb: 256, price: '79,999.00' }],
      stores: [{ store: 'Shop', url: 'https://shop.example', price: 77999 }],
    });
    expect(data.variants[0]?.price).toBe(79999);
    expect(data.stores[0]?.price).toBe(77999);
  });

  it('requires brand and model', () => {
    const result = phoneInputSchema.safeParse({ brand: '', model: '' });
    expect(result.success).toBe(false);
    expect(result.error?.issues.map((i) => i.path[0])).toEqual(['brand', 'model']);
  });
});

describe('readerReviewInputSchema', () => {
  const valid = {
    phoneId: '6f1c2a5e-8d1b-4b7a-9a0e-3c2d1e0f9a8b',
    name: 'Priya',
    rating: '4',
    body: 'The display is excellent outdoors and the battery lasts a full day.',
  };

  it('accepts a complete review and parses the rating', () => {
    const data = readerReviewInputSchema.parse(valid);
    expect(data.rating).toBe(4);
    expect(data.title).toBeUndefined();
  });

  it('explains what is missing', () => {
    expect(firstMessage(readerReviewInputSchema.safeParse({ ...valid, rating: '' }))?.message).toContain('rating');
    expect(firstMessage(readerReviewInputSchema.safeParse({ ...valid, rating: '6' }))?.message).toContain('1 to 5');
    expect(firstMessage(readerReviewInputSchema.safeParse({ ...valid, body: 'Too short.' }))?.message).toContain(
      'at least 30',
    );
    expect(firstMessage(readerReviewInputSchema.safeParse({ ...valid, phoneId: 'x' }))?.path[0]).toBe('phoneId');
  });
});

describe('stored JSON readers', () => {
  it('drops an invalid section without blanking the rest', () => {
    expect(readStoredSpecs({ display: { sizeInches: 'abc' }, battery: { capacityMah: 5000 } })).toEqual({
      battery: { capacityMah: 5000 },
    });
    expect(readStoredSpecs(null)).toEqual({});
    expect(readStoredSpecs([1, 2])).toEqual({});
  });

  it('keeps only valid list entries', () => {
    expect(readStoredVariants([{ ramGb: 8, storageGb: 128 }, { ramGb: 'x' }, 'junk'])).toEqual([
      { ramGb: 8, storageGb: 128 },
    ]);
    expect(readStoredVariants({})).toEqual([]);
  });

  it('still reads a price saved with paise before prices had to be whole', () => {
    expect(readStoredVariants([{ ramGb: 8, storageGb: 128, price: 79999.5 }])).toEqual([
      { ramGb: 8, storageGb: 128, price: 79999.5 },
    ]);
  });
});

describe('store links', () => {
  const base = { brand: 'Samsung', model: 'Galaxy S23' };
  const parse = (stores: unknown): ReturnType<typeof phoneInputSchema.safeParse> =>
    phoneInputSchema.safeParse({ ...base, stores });

  it('turns an Amazon ASIN into the product link and saves Amazon links in canonical form', () => {
    const data = phoneInputSchema.parse({
      ...base,
      stores: [
        { store: 'Amazon', url: ' b0bt9cxxxx ' },
        {
          store: 'Amazon',
          url: 'https://www.amazon.in/Samsung-Galaxy-S23-Ultra/dp/B0BT9CXXXX/ref=sr_1_3?crid=ABC&keywords=s23&qid=1700000000&sr=8-3&th=1',
        },
        { store: 'Flipkart', url: 'https://www.flipkart.com/p/itm?pid=MOB&lid=LST' },
      ],
    });
    expect(data.stores.map((store) => store.url)).toEqual([
      'https://www.amazon.in/dp/B0BT9CXXXX',
      'https://www.amazon.in/dp/B0BT9CXXXX?th=1',
      'https://www.flipkart.com/p/itm?pid=MOB&lid=LST',
    ]);
  });

  it('refuses an Amazon link that carries an affiliate tag, and a price typed for Amazon', () => {
    const tagged = parse([{ store: 'Amazon', url: 'https://www.amazon.in/dp/B0BT9CXXXX?tag=someone-21' }]);
    expect(tagged.success).toBe(false);
    expect(firstMessage(tagged)).toMatchObject({
      path: ['stores', 0, 'url'],
      message: expect.stringContaining('tag=') as string,
    });

    const priced = parse([{ store: 'Amazon', url: 'https://www.amazon.in/dp/B0BT9CXXXX', price: '1,09,999' }]);
    expect(priced.success).toBe(false);
    expect(firstMessage(priced)).toMatchObject({
      path: ['stores', 0, 'price'],
      message: expect.stringContaining('Check price on Amazon') as string,
    });

    // Other stores keep their prices.
    expect(parse([{ store: 'Croma', url: 'https://www.croma.com/p/1', price: '1,09,999' }]).success).toBe(true);
  });

  it('reads stored Amazon rows leniently: an old tag is stripped and a price saved before the rule is dropped', () => {
    expect(
      readStoredStores([
        { store: 'Amazon', url: 'https://www.amazon.in/dp/B0BT9CXXXX/ref=x?tag=old-21', price: 99999 },
        { store: 'Croma', url: 'https://www.croma.com/p/1', price: 109999 },
        { store: 'Broken', url: 'not a url' },
      ]),
    ).toEqual([
      { store: 'Amazon', url: 'https://www.amazon.in/dp/B0BT9CXXXX' },
      { store: 'Croma', url: 'https://www.croma.com/p/1', price: 109999 },
    ]);
  });
});

import { describe, expect, it } from 'vitest';
import {
  AMAZON_TAG_PATTERN,
  affiliateUrl,
  amazonAsin,
  amazonStore,
  amazonTagIn,
  asinToUrl,
  canonicalAmazonUrl,
  isAmazonUrl,
  tagStores,
} from '@/lib/phones/affiliate';

/** A product link as Amazon's search results hand it over, with someone else's tag on it. */
const LONG =
  'https://www.amazon.in/Samsung-Galaxy-S23-Ultra-Phantom/dp/B0BT9CXXXX/ref=sr_1_3?crid=1ABC&dib=eyJ2IjoiMSJ9&keywords=galaxy+s23+ultra&qid=1700000000&sprefix=galaxy%2Caps%2C300&sr=8-3&th=1&psc=1&tag=someone-21&linkCode=ll1';

describe('isAmazonUrl', () => {
  it('knows Amazon marketplaces and short links, not other stores or look-alike hosts', () => {
    for (const url of [
      'https://www.amazon.in/dp/B0BT9CXXXX',
      'https://amazon.in/dp/B0BT9CXXXX',
      'https://www.amazon.com/dp/B0BT9CXXXX',
      'https://www.amazon.co.uk/dp/B0BT9CXXXX',
      'https://amzn.in/d/abc123',
      'https://amzn.to/3abc',
    ]) {
      expect(isAmazonUrl(url), url).toBe(true);
    }
    for (const url of [
      'https://www.flipkart.com/p',
      'https://notamazon.in/dp/B0BT9CXXXX',
      'https://amazon.in.example.com/dp/B0BT9CXXXX',
      'not a url',
      '',
    ]) {
      expect(isAmazonUrl(url), url).toBe(false);
    }
  });
});

describe('canonicalAmazonUrl and affiliateUrl', () => {
  it('keeps the product and the chosen variation; drops the slug, the ref segment, tracking and other tags', () => {
    expect(canonicalAmazonUrl(LONG)).toBe('https://www.amazon.in/dp/B0BT9CXXXX?th=1&psc=1');
    expect(
      canonicalAmazonUrl('https://WWW.Amazon.in/gp/product/B0BT9CXXXX/ref=ox_sc_act_title_1?smid=A14CZOWI0VEHLG&psc=1'),
    ).toBe('https://www.amazon.in/dp/B0BT9CXXXX?smid=A14CZOWI0VEHLG&psc=1');
  });

  it('leaves pages without an ASIN, short links and other stores alone, apart from tracking parameters', () => {
    expect(canonicalAmazonUrl('https://www.amazon.in/s?k=galaxy+s23&ref=nb_sb_noss&tag=x-21')).toBe(
      'https://www.amazon.in/s?k=galaxy+s23',
    );
    expect(canonicalAmazonUrl('https://www.amazon.in/stores/page/ABC/ref=foo')).toBe(
      'https://www.amazon.in/stores/page/ABC',
    );
    expect(canonicalAmazonUrl('https://amzn.in/d/abc123')).toBe('https://amzn.in/d/abc123');
    expect(canonicalAmazonUrl('https://www.flipkart.com/p?pid=1&ref=x')).toBe('https://www.flipkart.com/p?pid=1&ref=x');
  });

  it('tags amazon.in links only, and only when a tag is configured', () => {
    expect(affiliateUrl(LONG, 'myblog-21')).toBe('https://www.amazon.in/dp/B0BT9CXXXX?th=1&psc=1&tag=myblog-21');
    expect(affiliateUrl(LONG, undefined)).toBe('https://www.amazon.in/dp/B0BT9CXXXX?th=1&psc=1');
    expect(affiliateUrl('https://www.amazon.com/dp/B0BT9CXXXX', 'myblog-21')).toBe(
      'https://www.amazon.com/dp/B0BT9CXXXX',
    );
    expect(affiliateUrl('https://amzn.in/d/abc123', 'myblog-21')).toBe('https://amzn.in/d/abc123');
    expect(affiliateUrl('https://www.flipkart.com/p', 'myblog-21')).toBe('https://www.flipkart.com/p');
  });

  it('tags a link the same way every time: a tagged link tagged again carries one tag', () => {
    const once = affiliateUrl(LONG, 'myblog-21');
    expect(affiliateUrl(once, 'myblog-21')).toBe(once);
    expect(affiliateUrl(once, 'other-21')).toBe('https://www.amazon.in/dp/B0BT9CXXXX?th=1&psc=1&tag=other-21');
  });
});

describe('ASINs and tags', () => {
  it('finds the ASIN in product links', () => {
    expect(amazonAsin(LONG)).toBe('B0BT9CXXXX');
    expect(amazonAsin('https://www.amazon.in/gp/aw/d/b0bt9cxxxx')).toBe('B0BT9CXXXX');
    expect(amazonAsin('https://www.amazon.in/s?k=phone')).toBeNull();
    expect(amazonAsin('https://www.flipkart.com/dp/B0BT9CXXXX')).toBeNull();
  });

  it('turns a bare ASIN into the amazon.in product link', () => {
    expect(asinToUrl(' b0bt9cxxxx ')).toBe('https://www.amazon.in/dp/B0BT9CXXXX');
    expect(asinToUrl('https://www.amazon.in/dp/B0BT9CXXXX')).toBeNull();
    expect(asinToUrl('B0BT9CXXX')).toBeNull();
  });

  it('reports another site’s tag on a pasted Amazon link', () => {
    expect(amazonTagIn(LONG)).toBe('someone-21');
    expect(amazonTagIn('https://www.amazon.in/dp/B0BT9CXXXX')).toBeNull();
    expect(amazonTagIn('https://www.flipkart.com/p?tag=someone-21')).toBeNull();
  });

  it('accepts tracking IDs of the Associates shape', () => {
    for (const tag of ['myblog-21', 'my-blog-20', 'blog_in-21']) expect(AMAZON_TAG_PATTERN.test(tag), tag).toBe(true);
    for (const tag of ['myblog', 'myblog-2', '-21', 'https://x', 'a b-21']) {
      expect(AMAZON_TAG_PATTERN.test(tag), tag).toBe(false);
    }
  });
});

describe('store lists', () => {
  const stores = [
    { store: 'Flipkart', url: 'https://www.flipkart.com/p', price: 109999 },
    { store: 'Amazon', url: 'https://www.amazon.in/dp/B0BT9CXXXX' },
  ];

  it('tags Amazon links for the page and leaves the rest as saved', () => {
    expect(tagStores(stores, 'myblog-21')).toEqual([
      stores[0],
      { store: 'Amazon', url: 'https://www.amazon.in/dp/B0BT9CXXXX?tag=myblog-21' },
    ]);
    expect(tagStores(stores, undefined)).toEqual(stores);
  });

  it('finds the Amazon link for the hero button', () => {
    expect(amazonStore(stores)?.store).toBe('Amazon');
    expect(amazonStore(stores.slice(0, 1))).toBeUndefined();
  });
});

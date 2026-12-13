import { PHASE_DEVELOPMENT_SERVER, PHASE_PRODUCTION_BUILD } from 'next/constants';
import { afterEach, describe, expect, it, vi } from 'vitest';
import nextConfig from '../../next.config';
import {
  blogPostingJsonLd,
  buildOpenGraph,
  buildRssFeed,
  collectionPageJsonLd,
  DEFAULT_SHARE_IMAGE,
  escapeXml,
  organizationJsonLd,
  serializeJsonLd,
  type FeedItem,
} from '@/lib/seo';
import { absoluteUrl, configuredSiteUrl, LOCAL_SITE_URL, siteConfig } from '@/lib/site';
import { affiliateInputSchema, postInputSchema, tagNameSchema } from '@/lib/validation';

const post: FeedItem = {
  slug: 'hello-world',
  title: 'Hello <World> & "friends"',
  description: 'A post about things & stuff',
  imageUrl: 'https://res.cloudinary.com/demo/image/upload/sample.jpg',
  publishedAt: '2026-11-30T09:00:00.000Z',
  updatedAt: '2026-12-01T09:00:00.000Z',
  tags: ['react', 'ai'],
  wordCount: 1000,
  html: '<p>Body ]]> with CDATA terminator</p>',
};

describe('JSON-LD', () => {
  it('builds a BlogPosting with absolute URLs', () => {
    const data = blogPostingJsonLd(post);
    expect(data['@type']).toBe('BlogPosting');
    expect(String(data.url)).toMatch(/^https?:\/\/.+\/blog\/hello-world$/);
    expect(data.image).toEqual([post.imageUrl]);
    expect(data.keywords).toBe('react, ai');
  });
  it('escapes < so content cannot close the script tag', () => {
    const json = serializeJsonLd({ headline: '</script><script>alert(1)</script>' });
    expect(json).not.toContain('</script>');
    expect(JSON.parse(json).headline).toBe('</script><script>alert(1)</script>');
  });
});

describe('RSS', () => {
  it('escapes XML and keeps CDATA well-formed', () => {
    const xml = buildRssFeed([post]);
    expect(xml).toContain('<title>Hello &lt;World&gt; &amp; &quot;friends&quot;</title>');
    expect(xml).toContain('<category>react</category>');
    expect(xml).toContain(']]]]><![CDATA[>');
    expect(xml.match(/<item>/g)).toHaveLength(1);
  });
});

describe('postInputSchema', () => {
  it('normalises form values', () => {
    const parsed = postInputSchema.parse({
      title: '  Title ',
      content: '<p>x</p>',
      imageUrl: '',
      tags: 'a, b, a',
      metaDescription: '',
      published: 'on',
    });
    expect(parsed).toEqual({
      title: 'Title',
      content: '<p>x</p>',
      imageUrl: null,
      tags: ['a', 'b'],
      metaDescription: null,
      published: true,
    });
  });
  it('accepts the legacy autosave checkbox values', () => {
    for (const [value, expected] of [
      ['on', true],
      ['true', true],
      ['off', false],
      ['false', false],
      [null, false],
    ] as const) {
      expect(postInputSchema.parse({ title: 't', content: 'c', published: value }).published).toBe(expected);
    }
  });
  it('rejects missing fields and non-https images', () => {
    expect(postInputSchema.safeParse({ title: '', content: 'c' }).success).toBe(false);
    expect(postInputSchema.safeParse({ title: 't', content: 'c', imageUrl: 'http://x.test/a.jpg' }).success).toBe(
      false,
    );
    expect(postInputSchema.safeParse({ title: 't', content: 'c', imageUrl: 'javascript:alert(1)' }).success).toBe(
      false,
    );
  });
});

describe('other schemas', () => {
  it('validates affiliate links as https URLs', () => {
    expect(affiliateInputSchema.safeParse({ productName: 'X', affiliateLink: 'https://amzn.to/abc' }).success).toBe(
      true,
    );
    expect(affiliateInputSchema.safeParse({ productName: 'X', affiliateLink: 'javascript:alert(1)' }).success).toBe(
      false,
    );
  });
  it('bounds tag names', () => {
    expect(tagNameSchema.parse('  web   dev ')).toBe('web dev');
    expect(tagNameSchema.safeParse('').success).toBe(false);
    expect(tagNameSchema.safeParse('x'.repeat(41)).success).toBe(false);
  });
});

describe('site-wide share metadata', () => {
  it('keeps site name, locale, type and the default card on pages that set openGraph', () => {
    expect(buildOpenGraph({ url: '/about' })).toEqual({
      type: 'website',
      url: '/about',
      siteName: siteConfig.name,
      locale: siteConfig.locale,
      images: [DEFAULT_SHARE_IMAGE],
    });
    expect(DEFAULT_SHARE_IMAGE).toMatchObject({ url: '/opengraph-image', width: 1200, height: 630 });
  });

  it('builds articles with their own image, and leaves images out when asked', () => {
    const article = buildOpenGraph({
      url: '/blog/hello-world',
      title: 'Hello',
      description: 'A post',
      images: [{ url: post.imageUrl as string, alt: 'Hello' }],
      article: { publishedTime: post.publishedAt, modifiedTime: post.updatedAt, tags: post.tags },
    });
    expect(article).toMatchObject({
      type: 'article',
      title: 'Hello',
      description: 'A post',
      siteName: siteConfig.name,
      publishedTime: post.publishedAt,
      tags: ['react', 'ai'],
      images: [{ url: post.imageUrl, alt: 'Hello' }],
    });
    // null: no `images` key at all, so an opengraph-image file next to the page applies.
    expect(buildOpenGraph({ url: '/phones/x', images: null })).not.toHaveProperty('images');
  });

  it('describes the publisher with the home-screen icon as its logo', () => {
    expect(organizationJsonLd()).toMatchObject({
      '@type': 'Organization',
      name: siteConfig.name,
      url: siteConfig.url,
      logo: { '@type': 'ImageObject', url: absoluteUrl('/apple-icon'), width: 180, height: 180 },
    });
  });

  it('lists a collection page with positions that continue across pages', () => {
    const data = collectionPageJsonLd({
      path: '/phones/page/2',
      name: 'Mobile phones, page 2',
      items: [
        { name: 'Phone A', path: '/phones/phone-a' },
        { name: 'Phone B', path: '/phones/phone-b' },
      ],
      startPosition: 13,
    });
    expect(data).toMatchObject({ '@type': 'CollectionPage', url: absoluteUrl('/phones/page/2') });
    expect(data.mainEntity).toEqual({
      '@type': 'ItemList',
      numberOfItems: 2,
      itemListElement: [
        { '@type': 'ListItem', position: 13, url: absoluteUrl('/phones/phone-a'), name: 'Phone A' },
        { '@type': 'ListItem', position: 14, url: absoluteUrl('/phones/phone-b'), name: 'Phone B' },
      ],
    });
  });

  it('escapes the five XML special characters', () => {
    expect(escapeXml(`a&b<c>d'e"f`)).toBe('a&amp;b&lt;c&gt;d&apos;e&quot;f');
  });
});

describe('site URL', () => {
  it('comes from NEXT_PUBLIC_SITE_URL, then NEXT_PUBLIC_BASE_URL, then the Vercel production domain', () => {
    expect(
      configuredSiteUrl({
        NEXT_PUBLIC_SITE_URL: 'https://blog.example.com/',
        NEXT_PUBLIC_BASE_URL: 'https://old.test',
      }),
    ).toBe('https://blog.example.com');
    expect(configuredSiteUrl({ NEXT_PUBLIC_BASE_URL: 'https://old.test' })).toBe('https://old.test');
    expect(configuredSiteUrl({ VERCEL_PROJECT_PRODUCTION_URL: 'blog.example.com' })).toBe('https://blog.example.com');
    expect(configuredSiteUrl({})).toBeNull();
  });

  it('lets an empty NEXT_PUBLIC_SITE_URL fall through to NEXT_PUBLIC_BASE_URL', () => {
    expect(configuredSiteUrl({ NEXT_PUBLIC_SITE_URL: '', NEXT_PUBLIC_BASE_URL: 'https://old.test' })).toBe(
      'https://old.test',
    );
    expect(configuredSiteUrl({ NEXT_PUBLIC_SITE_URL: '' })).toBeNull();
  });

  describe('in next.config.ts', () => {
    const SITE_URL_ENV = [
      'NEXT_PUBLIC_SITE_URL',
      'NEXT_PUBLIC_BASE_URL',
      'VERCEL_PROJECT_PRODUCTION_URL',
      'VERCEL',
      'SITE_URL_WARNING_SHOWN',
    ];

    afterEach(() => {
      vi.unstubAllEnvs();
      vi.restoreAllMocks();
    });

    it('warns once per production build without a site URL, and the build goes on', () => {
      for (const key of SITE_URL_ENV) vi.stubEnv(key, undefined);
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

      expect(nextConfig(PHASE_DEVELOPMENT_SERVER)).toMatchObject({ poweredByHeader: false });
      expect(warn).not.toHaveBeenCalled();
      // The main process and every build worker evaluate the config; the workers inherit its environment.
      expect(nextConfig(PHASE_PRODUCTION_BUILD)).toMatchObject({ poweredByHeader: false });
      expect(nextConfig(PHASE_PRODUCTION_BUILD)).toMatchObject({ poweredByHeader: false });
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn.mock.calls[0]?.[0]).toContain('NEXT_PUBLIC_SITE_URL is not set');
      expect(warn.mock.calls[0]?.[0]).toContain(LOCAL_SITE_URL);
    });

    it('warns exactly when the app would fall back to the local URL', () => {
      const cases: Record<string, string>[] = [
        {},
        { NEXT_PUBLIC_SITE_URL: 'https://blog.example.com' },
        { NEXT_PUBLIC_BASE_URL: 'https://old.example.com' },
        { NEXT_PUBLIC_SITE_URL: '', NEXT_PUBLIC_BASE_URL: 'https://old.example.com' },
        { VERCEL_PROJECT_PRODUCTION_URL: 'blog.example.com' },
        { NEXT_PUBLIC_SITE_URL: '' },
        { VERCEL: '1' },
      ];
      for (const env of cases) {
        for (const key of SITE_URL_ENV) vi.stubEnv(key, undefined);
        for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
        const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
        nextConfig(PHASE_PRODUCTION_BUILD);
        const fallsBack = configuredSiteUrl(env) === null && env.VERCEL !== '1';
        expect(warn, JSON.stringify(env)).toHaveBeenCalledTimes(fallsBack ? 1 : 0);
        warn.mockRestore();
      }
    });

    it('stays quiet when a site URL is set or the build runs on Vercel', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
      for (const env of [{ NEXT_PUBLIC_SITE_URL: 'https://blog.example.com' }, { VERCEL: '1' }]) {
        for (const key of SITE_URL_ENV) vi.stubEnv(key, undefined);
        for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
        nextConfig(PHASE_PRODUCTION_BUILD);
      }
      expect(warn).not.toHaveBeenCalled();
    });
  });
});

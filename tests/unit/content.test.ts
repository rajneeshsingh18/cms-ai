import { describe, expect, it } from 'vitest';
import {
  buildExcerpt,
  countWords,
  htmlToText,
  parsePageNumber,
  parseTagList,
  readingMinutes,
  safeDecode,
  slugify,
  truncate,
  uniqueSlug,
} from '@/lib/content';

describe('htmlToText', () => {
  it('strips tags and keeps word boundaries between blocks', () => {
    expect(htmlToText('<h2>Title</h2><p>First<strong>bold</strong></p><p>Second</p>')).toBe('Title Firstbold Second');
  });
  it('decodes named and numeric entities', () => {
    expect(htmlToText('<p>Tom &amp; Jerry &#8212; &quot;fun&quot; &#x27;ok&#x27;&nbsp;!</p>')).toBe(
      'Tom & Jerry — "fun" \'ok\' !',
    );
  });
  it('drops script and style contents entirely', () => {
    expect(htmlToText('<p>a</p><script>alert(1)</script><style>p{}</style><p>b</p>')).toBe('a b');
  });
});

describe('truncate / buildExcerpt', () => {
  it('leaves short text alone', () => {
    expect(truncate('short text', 50)).toBe('short text');
  });
  it('cuts at a word boundary and adds an ellipsis', () => {
    const result = truncate('The quick brown fox jumps over the lazy dog', 20);
    expect(result).toBe('The quick brown fox…');
    expect(result.length).toBeLessThanOrEqual(20);
  });
  it('prefers the meta description when present', () => {
    expect(buildExcerpt('<p>Body text</p>', '  Custom summary  ')).toBe('Custom summary');
    expect(buildExcerpt('<p>Body text</p>', '   ')).toBe('Body text');
    expect(buildExcerpt('<p>Body text</p>', null)).toBe('Body text');
  });
});

describe('reading time', () => {
  it('counts words and never reports zero minutes', () => {
    expect(countWords('  one two   three ')).toBe(3);
    expect(countWords('')).toBe(0);
    expect(readingMinutes(0)).toBe(1);
    expect(readingMinutes(900)).toBe(4);
  });
});

describe('slugify / uniqueSlug', () => {
  it('produces lowercase, hyphenated ASCII', () => {
    expect(slugify('Hello, World! Next.js 15 & React')).toBe('hello-world-next-js-15-react');
  });
  it('folds accents', () => {
    expect(slugify('Café Crème Brûlée')).toBe('cafe-creme-brulee');
  });
  it('never returns an empty slug', () => {
    expect(slugify('日本語のタイトル')).toBe('post');
    expect(slugify('!!!')).toBe('post');
  });
  it('bounds length without a trailing hyphen', () => {
    const slug = slugify('word '.repeat(40), 30);
    expect(slug.length).toBeLessThanOrEqual(30);
    expect(slug.endsWith('-')).toBe(false);
  });
  it('appends a suffix like the original implementation', () => {
    expect(uniqueSlug('My Post', 'abc123')).toBe('my-post-abc123');
    expect(uniqueSlug('My Post')).toMatch(/^my-post-[a-z0-9]{6}$/);
  });
});

describe('parseTagList', () => {
  it('trims, collapses whitespace and de-duplicates case-insensitively', () => {
    expect(parseTagList(' React, react ,  web   dev,, Next.js ')).toEqual(['React', 'web dev', 'Next.js']);
  });
  it('handles empty input', () => {
    expect(parseTagList('')).toEqual([]);
    expect(parseTagList(null)).toEqual([]);
  });
  it('caps the number and length of tags', () => {
    const many = Array.from({ length: 20 }, (_, i) => `tag${i}`).join(',');
    expect(parseTagList(many)).toHaveLength(10);
    expect(parseTagList('x'.repeat(100))[0]).toHaveLength(40);
  });
});

describe('parsePageNumber', () => {
  it('accepts positive integers only', () => {
    expect(parsePageNumber('3')).toBe(3);
    expect(parsePageNumber(['2', '5'])).toBe(2);
    for (const bad of [undefined, '', '0', '-1', '1.5', 'abc', '1e3', '9999999']) {
      expect(parsePageNumber(bad)).toBeNull();
    }
  });
});

describe('safeDecode', () => {
  it('decodes valid sequences and tolerates malformed ones', () => {
    expect(safeDecode('web%20dev')).toBe('web dev');
    expect(safeDecode('100%')).toBe('100%');
  });
});

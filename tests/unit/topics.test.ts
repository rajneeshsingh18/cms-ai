import * as React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import TopicIndex from '@/components/TopicIndex';
import { anchorFor, filterGroups, groupByInitial, matchesTopic, topicCount } from '@/lib/topics';

const TAGS = [
  { name: 'react', count: 6 },
  { name: 'Samsung', count: 9 },
  { name: '5G', count: 2 },
  { name: 'Galaxy S23 Ultra', count: 1 },
  { name: 'android', count: 4 },
  { name: 'C++', count: 1 },
];

describe('groupByInitial', () => {
  it('groups A to Z without regard to case, with digits and symbols under "#" first', () => {
    const groups = groupByInitial(TAGS);
    expect(groups.map((group) => group.letter)).toEqual(['#', 'A', 'C', 'G', 'R', 'S']);
    expect(groups[0]?.items.map((tag) => tag.name)).toEqual(['5G']);
    expect(groups.find((group) => group.letter === 'S')?.items.map((tag) => tag.name)).toEqual(['Samsung']);
  });

  it('names the anchors so letters and "#" both have a valid id', () => {
    expect(anchorFor('A')).toBe('letter-A');
    expect(anchorFor('#')).toBe('letter-other');
  });
});

describe('the finder', () => {
  it('ignores case, spaces and punctuation', () => {
    expect(matchesTopic('Galaxy S23 Ultra', 's23 ultra')).toBe(true);
    expect(matchesTopic('Galaxy S23 Ultra', 'S23ULTRA')).toBe(true);
    expect(matchesTopic('C++', 'c+')).toBe(true);
    expect(matchesTopic('react', 'next')).toBe(false);
    expect(matchesTopic('react', '   ')).toBe(true);
  });

  it('keeps only matching topics and drops empty letters; blank keeps everything', () => {
    const groups = groupByInitial(TAGS);
    expect(filterGroups(groups, 'an')).toEqual([{ letter: 'A', items: [{ name: 'android', count: 4 }] }]);
    expect(filterGroups(groups, 'S')).toEqual([
      { letter: 'G', items: [{ name: 'Galaxy S23 Ultra', count: 1 }] },
      { letter: 'S', items: [{ name: 'Samsung', count: 9 }] },
    ]);
    expect(filterGroups(groups, '')).toEqual(groups);
    expect(filterGroups(groups, 'zzz')).toEqual([]);
  });

  it('counts topics in words', () => {
    expect(topicCount(1)).toBe('1 topic');
    expect(topicCount(51)).toBe('51 topics');
  });
});

describe('TopicIndex markup', () => {
  // Vitest compiles TSX with the classic runtime, which needs a global React (as in phones-page.test.ts).
  (globalThis as { React?: typeof React }).React = React;
  const html = renderToStaticMarkup(React.createElement(TopicIndex, { groups: groupByInitial(TAGS) }));

  it('renders the rail as navigation with a jump link per letter, before the list', () => {
    expect(html).toContain('aria-label="Jump to letter"');
    for (const letter of ['other', 'A', 'C', 'G', 'R', 'S']) expect(html).toContain(`href="#letter-${letter}"`);
    expect(html.indexOf('Jump to letter')).toBeLessThan(html.indexOf('id="letter-A"'));
    // No letter is current before scrolling.
    expect(html).not.toContain('aria-current');
  });

  it('gives every letter a labelled section and every topic one encoded link with its count', () => {
    expect(html).toContain('<section id="letter-S" data-letter="S"');
    expect(html).toContain('href="/tags/C%2B%2B"');
    expect(html).toContain('href="/tags/Galaxy%20S23%20Ultra"');
    expect(html).toMatch(/Samsung<\/span><span[^>]*>9<span class="sr-only"> stories<\/span>/);
    expect(html).toMatch(/C\+\+<\/span><span[^>]*>1<span class="sr-only"> story<\/span>/);
  });

  it('shows the finder only when scripts run, and the count for everyone with scripts', () => {
    expect(html).toContain('class="hidden js:block"');
    expect(html).toContain('Find a topic');
    expect(html).toContain('6 topics, A to Z.');
    expect(html).toContain('role="status"');
  });
});

import { describe, expect, it } from 'vitest';
import { contactTopicLabel } from '@/lib/contact';
import { normaliseSearchQuery } from '@/lib/content';
import { addHeadingAnchors, cleanHeadingLabel } from '@/lib/toc';
import { contactInputSchema, firstErrors } from '@/lib/validation';

describe('addHeadingAnchors', () => {
  it('adds unique ids to h2s and returns the table of contents in order', () => {
    const html =
      '<p>Intro</p><h2>Battery &amp; charging</h2><p>a</p><h2 style="text-align:center">Camera</h2><h2>Camera</h2>';
    const { html: out, toc } = addHeadingAnchors(html);
    expect(toc).toEqual([
      { id: 'battery-charging', text: 'Battery & charging' },
      { id: 'camera', text: 'Camera' },
      { id: 'camera-2', text: 'Camera' },
    ]);
    expect(out).toContain('<h2 id="battery-charging">Battery &amp; charging</h2>');
    expect(out).toContain('<h2 style="text-align:center" id="camera">Camera</h2>');
    expect(out).toContain('<h2 id="camera-2">Camera</h2>');
  });

  it('skips empty headings, keeps inline markup and never reuses page ids', () => {
    const { html, toc } = addHeadingAnchors('<h2> </h2><h2><strong>Main</strong></h2><h2>📱</h2>');
    expect(toc).toEqual([
      { id: 'main-2', text: 'Main' },
      { id: 'section-3', text: '📱' },
    ]);
    expect(html).toContain('<h2> </h2>');
    expect(html).toContain('<h2 id="main-2"><strong>Main</strong></h2>');
  });

  it('cleans "H2:" prefixes left by AI drafts from the label only', () => {
    expect(cleanHeadingLabel('H2: The Verdict')).toBe('The Verdict');
    expect(cleanHeadingLabel('h3 :  Pros and cons')).toBe('Pros and cons');
    expect(cleanHeadingLabel('H2O resistance')).toBe('H2O resistance');
    const { html, toc } = addHeadingAnchors('<h2>H2: The Verdict</h2>');
    expect(toc).toEqual([{ id: 'the-verdict', text: 'The Verdict' }]);
    expect(html).toBe('<h2 id="the-verdict">H2: The Verdict</h2>');
  });
});

describe('normaliseSearchQuery', () => {
  it('trims, collapses whitespace and keeps letters intact', () => {
    expect(normaliseSearchQuery('  galaxy   s25\tultra ')).toBe('galaxy s25 ultra');
    expect(normaliseSearchQuery('samsung smartphones')).toBe('samsung smartphones');
  });

  it('takes the first value of a repeated parameter and bounds the length', () => {
    expect(normaliseSearchQuery(['oneplus', 'ignored'])).toBe('oneplus');
    expect(normaliseSearchQuery(undefined)).toBe('');
    expect(normaliseSearchQuery('x'.repeat(500))).toHaveLength(100);
  });
});

describe('contactInputSchema', () => {
  const valid = {
    name: 'Asha',
    email: 'asha@example.com',
    topic: 'review',
    message: 'Please review the Nothing Phone (3a) against the Nord CE5.',
  };

  it('accepts a complete message and trims it', () => {
    const parsed = contactInputSchema.parse({ ...valid, name: '  Asha  ' });
    expect(parsed.name).toBe('Asha');
    expect(parsed.topic).toBe('review');
  });

  it('returns a fixable message for each invalid field', () => {
    const result = contactInputSchema.safeParse({ name: '', email: 'not-an-email', topic: 'spam', message: 'hi' });
    expect(result.success).toBe(false);
    if (result.success) return;
    expect(firstErrors(result.error)).toEqual({
      name: 'Enter your name.',
      email: 'Enter an email address like name@example.com.',
      topic: 'Choose what your message is about.',
      message: 'Write at least 20 characters so we can help.',
    });
  });

  it('rejects oversized input and non-string values', () => {
    expect(contactInputSchema.safeParse({ ...valid, message: 'a'.repeat(5001) }).success).toBe(false);
    expect(contactInputSchema.safeParse({ ...valid, name: null }).success).toBe(false);
  });

  it('labels topics for the admin inbox', () => {
    expect(contactTopicLabel('correction')).toBe('Report a correction');
    expect(contactTopicLabel('unknown')).toBe('unknown');
  });
});

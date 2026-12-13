import { describe, expect, it } from 'vitest';
import { sanitizePostHtml } from '@/lib/sanitize';

describe('sanitizePostHtml', () => {
  it('removes script tags, event handlers and javascript: URLs', () => {
    const dirty =
      '<p onclick="steal()">Hi<script>alert(1)</script></p><img src="x" onerror="alert(1)"><a href="javascript:alert(1)">x</a><iframe src="https://evil.test"></iframe>';
    const clean = sanitizePostHtml(dirty);
    expect(clean).not.toMatch(/script|onclick|onerror|javascript:|iframe/i);
    expect(clean).toContain('<p>Hi</p>');
  });

  it('keeps the formatting the editor produces', () => {
    const html =
      '<h2>Heading</h2><p style="text-align: center"><strong>b</strong> <em>i</em> <u>u</u> <s>s</s></p><ul><li>one</li></ul><pre><code class="language-ts">const a = 1;</code></pre><blockquote><p>q</p></blockquote>';
    // sanitize-html re-serialises style declarations without the space after the colon.
    expect(sanitizePostHtml(html)).toBe(html.replace('text-align: center', 'text-align:center'));
  });

  it('allows only safe inline styles', () => {
    const clean = sanitizePostHtml('<p style="text-align:left; position:fixed; background:url(x)">t</p>');
    expect(clean).toBe('<p style="text-align:left">t</p>');
  });

  it('keeps the affiliate CTA button styles but nothing more', () => {
    const clean = sanitizePostHtml(
      '<a href="https://shop.test" style="display:inline-block;padding:10px 20px;background-color:#007bff;color:white;text-decoration:none;border-radius:5px;position:absolute">Buy</a>',
    );
    expect(clean).toContain('background-color:#007bff');
    expect(clean).not.toContain('position');
  });

  it('adds noopener noreferrer to target=_blank links and keeps sponsored/nofollow', () => {
    const clean = sanitizePostHtml('<a href="https://a.test" target="_blank" rel="sponsored evil">x</a>');
    expect(clean).toMatch(/rel="[^"]*sponsored[^"]*"/);
    expect(clean).toMatch(/noopener/);
    expect(clean).toMatch(/noreferrer/);
    expect(clean).not.toContain('evil');
  });

  it('drops target on same-tab links', () => {
    expect(sanitizePostHtml('<a href="https://a.test" target="_self">x</a>')).toBe('<a href="https://a.test">x</a>');
  });

  it('rejects protocol-relative and data: image sources', () => {
    expect(sanitizePostHtml('<img src="//evil.test/x.png">')).not.toContain('evil');
    expect(sanitizePostHtml('<img src="data:image/svg+xml;base64,PHN2Zz4=">')).not.toContain('data:');
  });

  it('demotes h1 and lazy-loads images only when asked (render time)', () => {
    const html = '<h1>T</h1><img src="https://a.test/x.png" alt="x">';
    expect(sanitizePostHtml(html)).toContain('<h1>T</h1>');
    const rendered = sanitizePostHtml(html, { demoteH1: true, lazyImages: true });
    expect(rendered).toContain('<h2>T</h2>');
    expect(rendered).toContain('loading="lazy"');
    expect(rendered).toContain('decoding="async"');
  });
});

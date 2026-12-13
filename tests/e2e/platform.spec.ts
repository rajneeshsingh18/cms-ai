import { expect, test } from '@playwright/test';

/** HTTP-level guarantees: caching, security headers, feeds, crawl directives, auth gating. */

test('public pages are cacheable and carry security headers', async ({ request }) => {
  for (const path of ['/', '/blog/what-actually-moves-lcp-on-mobile', '/tags/react', '/topic']) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const headers = response.headers();
    expect(headers['cache-control'], path).toMatch(/s-maxage=3600/);
    expect(headers['content-security-policy'], path).toContain("frame-ancestors 'none'");
    expect(headers['content-security-policy'], path).toContain("object-src 'none'");
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['referrer-policy']).toBe('strict-origin-when-cross-origin');
    expect(headers['strict-transport-security']).toContain('max-age=');
    expect(headers['x-powered-by']).toBeUndefined();
  }
});

test('public HTML ships no Clerk code and no Google API key', async ({ request }) => {
  const html = await (await request.get('/')).text();
  expect(html).not.toMatch(/clerk/i);
  expect(html).not.toMatch(/AIza[0-9A-Za-z_-]{35}/);
});

test('public pages load one render-blocking stylesheet', async ({ request }) => {
  // Next merges CSS into one file only while it stays under 100 KB (uncompressed).
  // Past that, the font CSS ships separately and costs a round trip before first paint.
  // Phone pages too: a second sheet there broke the header (ADR-017).
  for (const path of ['/', '/blog/what-actually-moves-lcp-on-mobile', '/phones', '/phones/samsung-galaxy-s23-ultra']) {
    const html = await (await request.get(path)).text();
    expect(html.match(/<link rel="stylesheet"/g), path).toHaveLength(1);
  }
});

test('RSS feed, sitemap and robots.txt are valid', async ({ request }) => {
  const feed = await request.get('/feed.xml');
  expect(feed.headers()['content-type']).toContain('application/rss+xml');
  const xml = await feed.text();
  expect(xml).toContain('<rss version="2.0"');
  expect((xml.match(/<item>/g) ?? []).length).toBeGreaterThan(5);

  const sitemap = await (await request.get('/sitemap.xml')).text();
  expect(sitemap).toContain('/blog/what-actually-moves-lcp-on-mobile');
  expect(sitemap).toContain('/topic');
  expect(sitemap).not.toMatch(/<loc>[^<]*\/tags<\/loc>/);
  // Drafts must never leak into the sitemap (the seed's two unpublished posts).
  expect(sitemap).not.toContain('/blog/draft-notes-on-streaming-ssr');
  expect(sitemap).not.toContain('/blog/draft-comparing-headless-cms-options');
  expect(await (await request.get('/feed.xml')).text()).not.toContain('draft-notes-on-streaming-ssr');

  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Disallow: /dashboard');
  expect(robots).toMatch(/Sitemap: .*\/sitemap\.xml/);
});

test('drafts are not publicly reachable', async ({ request }) => {
  expect((await request.get('/blog/draft-notes-on-streaming-ssr')).status()).toBe(404);
});

test('admin API rejects anonymous callers', async ({ request }) => {
  const response = await request.post('/api/posts', { data: { title: 'x', content: 'y' }, maxRedirects: 0 });
  expect([401, 404, 307]).toContain(response.status());
});

test('admin pages redirect anonymous visitors to sign-in', async ({ page }) => {
  test.skip(!process.env.CLERK_SECRET_KEY, 'requires real Clerk keys');
  await page.goto('/dashboard');
  await expect(page).toHaveURL(/sign-in/);
  // The contact inbox holds personal data: it must be behind the same gate.
  await page.goto('/messages');
  await expect(page).toHaveURL(/sign-in/);
});

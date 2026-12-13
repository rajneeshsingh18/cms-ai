import { expect, test, type Page } from '@playwright/test';

/**
 * Phone pages, listings, share cards and the sitemap. Assumes the
 * deterministic seed (prisma/seed-phones.ts via prisma/seed.ts): three
 * published phones, the draft `oneplus-13`, and, on a local database (as in
 * CI), five approved reader reviews of the S23 Ultra plus a pending and a
 * rejected one.
 */

// Scroll motion must never be what makes content visible; check the pages as reduced-motion readers get them.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const ULTRA = '/phones/samsung-galaxy-s23-ultra';
/** Newest launch first: the Pixel (2024), then the two 2023 Samsungs, most recently published first. */
const PUBLISHED = ['/phones/google-pixel-9-pro', ULTRA, '/phones/samsung-galaxy-s23'];
const DRAFT = '/phones/oneplus-13';

interface JsonLdNode {
  '@type'?: string;
  review?: { reviewRating?: { ratingValue?: number; bestRating?: number } };
  aggregateRating?: { ratingCount?: number; reviewCount?: number; bestRating?: number };
}

async function jsonLdNodes(page: Page): Promise<JsonLdNode[]> {
  const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
  return blocks.flatMap((text) => {
    const data = JSON.parse(text) as JsonLdNode | JsonLdNode[];
    return Array.isArray(data) ? data : [data];
  });
}

async function cardLinks(page: Page, gridName: string): Promise<(string | null)[]> {
  const grid = page.getByRole('region', { name: gridName });
  return grid.getByRole('link').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
}

test('/phones lists every published phone, newest launch first, and not the draft', async ({ page }) => {
  const response = await page.goto('/phones');
  expect(response?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Mobile phones: specs, prices and reviews');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/phones$/);

  expect(await cardLinks(page, 'All phones, newest first')).toEqual(PUBLISHED);
  expect(await page.content()).not.toContain('oneplus-13');

  // Brand chips count only published phones: the draft's brand has no hub.
  const brands = page.getByRole('navigation', { name: 'Phone brands' });
  await expect(brands.getByRole('link', { name: /^All phones/ })).toHaveAttribute('aria-current', 'page');
  await expect(brands.getByRole('link', { name: /^Samsung/ })).toHaveAttribute('href', '/phones/brand/samsung');
  await expect(brands.getByRole('link', { name: /^OnePlus/ })).toHaveCount(0);

  // Three phones fit on one page.
  await expect(page.getByRole('navigation', { name: 'Pagination' })).toHaveCount(0);
  const types = (await jsonLdNodes(page)).map((node) => node['@type']);
  expect(types).toEqual(expect.arrayContaining(['BreadcrumbList', 'CollectionPage']));
});

test('listing pages have one URL each and unknown phones or brands are real 404s', async ({ page, request }) => {
  const first = await request.get('/phones/page/1', { maxRedirects: 0 });
  expect(first.status()).toBe(308);
  expect(first.headers()['location']).toMatch(/\/phones$/);

  for (const path of [
    DRAFT,
    '/phones/no-such-phone',
    '/phones/brand/oneplus',
    '/phones/brand/nobody',
    '/phones/page/2',
  ]) {
    expect((await page.goto(path))?.status(), path).toBe(404);
  }
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});

test('a brand hub lists only that brand and links back to all phones', async ({ page }) => {
  await page.goto('/phones');
  await page
    .getByRole('navigation', { name: 'Phone brands' })
    .getByRole('link', { name: /^Samsung/ })
    .click();
  await expect(page).toHaveURL(/\/phones\/brand\/samsung$/);

  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Samsung phones');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/phones\/brand\/samsung$/);
  const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(crumbs.getByRole('link', { name: 'Phones', exact: true })).toHaveAttribute('href', '/phones');
  await expect(crumbs.locator('[aria-current="page"]')).toHaveText('Samsung');

  expect(await cardLinks(page, 'Samsung phones')).toEqual([ULTRA, '/phones/samsung-galaxy-s23']);
  const types = (await jsonLdNodes(page)).map((node) => node['@type']);
  expect(types).toEqual(expect.arrayContaining(['BreadcrumbList', 'CollectionPage']));
});

test('a phone page has one h1, breadcrumbs, a canonical, the spec table and Product structured data', async ({
  page,
}) => {
  const response = await page.goto(ULTRA);
  expect(response?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Galaxy S23 Ultra');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/phones\/samsung-galaxy-s23-ultra$/);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{20,}/);

  const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(crumbs.getByRole('link', { name: 'Phones', exact: true })).toHaveAttribute('href', '/phones');
  await expect(crumbs.getByRole('link', { name: 'Samsung', exact: true })).toHaveAttribute(
    'href',
    '/phones/brand/samsung',
  );

  const specs = page.locator('#specs');
  await expect(specs.locator('table').first()).toBeVisible();
  await expect(specs.locator('th[scope="row"]', { hasText: 'Chipset' }).first()).toBeVisible();
  await expect(specs).toContainText('Snapdragon 8 Gen 2 for Galaxy');

  const nodes = await jsonLdNodes(page);
  const product = nodes.find((node) => node['@type'] === 'Product');
  expect(product?.review?.reviewRating).toMatchObject({ ratingValue: 8.8, bestRating: 10 });
  // The seed writes reader reviews only to a local database. With them, only the five approved ones count
  // (not the pending or rejected one); without them, as on a hosted preview database, there is no aggregate.
  const rated = await page.locator('#reader-reviews').getByRole('list', { name: 'Ratings by stars' }).count();
  if (rated > 0) {
    expect(product?.aggregateRating).toMatchObject({ ratingCount: 5, reviewCount: 5, bestRating: 5 });
  } else {
    expect(product?.aggregateRating).toBeUndefined();
  }
  expect(nodes.map((node) => node['@type'])).toContain('BreadcrumbList');
});

for (const how of ['focus()', 'Tab', 'Shift+Tab'] as const) {
  test(`a control reached by ${how} on a phone page is never hidden under the sticky bars`, async ({ page }) => {
    await page.goto(ULTRA);
    const nav = page.getByRole('navigation', { name: 'On this page' });
    const link = page.locator('#specs').getByRole('link', { name: 'Tell us' });
    // Park the link just below html's 5rem (80px) scroll-padding, under the stuck section nav,
    // and for the keys, focus its neighbour without scrolling.
    await link.evaluate((element, step) => {
      window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY - 88);
      if (step === 0) return;
      const focusable = [...document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea')].filter(
        (node) => node.tabIndex >= 0 && node.getClientRects().length > 0,
      );
      focusable[focusable.indexOf(element as HTMLElement) + step]?.focus({ preventScroll: true });
    }, { 'focus()': 0, Tab: -1, 'Shift+Tab': 1 }[how]);
    const bar = await nav.boundingBox();
    const parked = await link.boundingBox();
    if (!bar || !parked) throw new Error('the section nav or the link is not rendered');
    const barBottom = bar.y + bar.height;
    // The browser counts the link as in view here, below the scroll-padding, and would leave it under the nav.
    expect(parked.y).toBeGreaterThan(80);
    expect(parked.y).toBeLessThan(barBottom);

    if (how === 'focus()') await link.focus();
    else await page.keyboard.press(how);
    await expect(link).toBeFocused();
    const box = await link.boundingBox();
    // The focus ring is a 3px outline 2px outside the link: all of it must sit below the nav.
    expect((box?.y ?? 0) - 5).toBeGreaterThanOrEqual(barBottom);
  });
}

test('tabbing along the stuck section nav leaves the page where it is', async ({ page }) => {
  await page.goto(ULTRA);
  await page.evaluate(() => window.scrollTo(0, (document.getElementById('specs')?.offsetTop ?? 0) + 400));
  const links = page.getByRole('navigation', { name: 'On this page' }).getByRole('link');
  await links.nth(1).evaluate((element) => (element as HTMLElement).focus({ preventScroll: true }));
  const before = await page.evaluate(() => window.scrollY);
  await page.keyboard.press('Tab');
  await expect(links.nth(2)).toBeFocused();
  // Scrolling cannot move a stuck bar's links. The browser itself nudges the page by the 16px
  // of the link that lies inside html's 5rem scroll-padding; nothing may add to that.
  expect(Math.abs((await page.evaluate(() => window.scrollY)) - before)).toBeLessThanOrEqual(16);
});

test('a phone page shares its own generated PNG card', async ({ page, request }) => {
  await page.goto(ULTRA);
  const image = await page.locator('meta[property="og:image"]').first().getAttribute('content');
  expect(image).toMatch(/\/phones\/samsung-galaxy-s23-ultra\/opengraph-image/);
  await expect(page.locator('meta[property="og:image:width"]').first()).toHaveAttribute('content', '1200');
  await expect(page.locator('meta[property="og:image:alt"]').first()).toHaveAttribute('content', /.{10,}/);
  await expect(page.locator('meta[property="og:site_name"]')).toHaveAttribute('content', 'My AI Blog');

  // og:image is absolute (metadataBase); fetch its path from the server under test.
  const url = new URL(image ?? '');
  const response = await request.get(`${url.pathname}${url.search}`);
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toBe('image/png');
  expect(response.headers()['cache-control']).toMatch(/s-maxage=3600/);
  expect((await response.body()).subarray(1, 4).toString('ascii')).toBe('PNG');
});

test('a share card URL with no published phone redirects to the site-wide card', async ({ page, request }) => {
  await page.goto(ULTRA);
  const image = new URL((await page.locator('meta[property="og:image"]').first().getAttribute('content')) ?? '');
  // An unknown slug and the draft: a cheap redirect instead of a card rendered for every made-up URL.
  for (const phone of ['/phones/no-such-phone', DRAFT]) {
    const path = `${image.pathname.replace(ULTRA, phone)}${image.search}`;
    const response = await request.get(path, { maxRedirects: 0 });
    expect(response.status(), path).toBe(307);
    expect(response.headers()['location'], path).toMatch(/\/opengraph-image$/);
  }
  // Followed, it ends at the site's own PNG card, so a crawler still gets an image.
  const followed = await request.get(`${image.pathname.replace(ULTRA, DRAFT)}${image.search}`);
  expect(followed.status()).toBe(200);
  expect(followed.headers()['content-type']).toBe('image/png');
});

test('pages that set openGraph keep the site name, type and default share card', async ({ page }) => {
  for (const path of ['/phones', '/about']) {
    await page.goto(path);
    await expect(page.locator('meta[property="og:site_name"]'), path).toHaveAttribute('content', 'My AI Blog');
    await expect(page.locator('meta[property="og:type"]'), path).toHaveAttribute('content', 'website');
    await expect(page.locator('meta[property="og:image"]').first(), path).toHaveAttribute(
      'content',
      /\/opengraph-image$/,
    );
  }
  // The root layout lets Google show large image previews on pages without robots metadata of their own.
  await expect(page.locator('meta[name="googlebot"]')).toHaveAttribute('content', /max-image-preview:large/);
});

test('the sitemap lists phones, brand hubs and /phones, and never the draft', async ({ request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const path of ['/phones', '/phones/brand/samsung', '/phones/brand/google', ...PUBLISHED]) {
    expect(sitemap, path).toContain(`${path}</loc>`);
  }
  // The draft, and the hub of its brand, which has no published phone. Other OnePlus content may be listed.
  expect(sitemap).not.toContain(`${DRAFT}</loc>`);
  expect(sitemap).not.toContain('/phones/brand/oneplus</loc>');
});

test('phone pages are cacheable and carry security headers', async ({ request }) => {
  for (const path of ['/phones', '/phones/brand/samsung', ULTRA]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const headers = response.headers();
    expect(headers['cache-control'], path).toMatch(/s-maxage=3600/);
    expect(headers['content-security-policy'], path).toContain("frame-ancestors 'none'");
    expect(headers['x-content-type-options'], path).toBe('nosniff');
  }
});

test('the header links to Phones and marks it current on phone pages', async ({ page, isMobile }) => {
  await page.goto(ULTRA);
  if (isMobile) await page.getByRole('button', { name: 'Menu' }).click();
  const nav = isMobile ? page.locator('#mobile-menu') : page.getByRole('banner');
  const link = nav.getByRole('link', { name: 'Phones', exact: true });
  await expect(link).toHaveAttribute('href', '/phones');
  await expect(link).toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Phones', exact: true })).toHaveAttribute(
    'href',
    '/phones',
  );
});

test('the header keeps its desktop layout after leaving a phone page', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The desktop navigation is what a second stylesheet hid.');
  // React keeps every stylesheet it has loaded, so a sheet that only phone pages
  // load would still be there on the next page, re-sorting its utilities (ADR-017).
  await page.goto(ULTRA);
  const banner = page.getByRole('banner');
  await banner.getByRole('link', { name: 'Home', exact: true }).click();
  await page.waitForURL((url) => url.pathname === '/');
  await expect(page.locator('link[rel="stylesheet"]')).toHaveCount(1);
  await expect(banner.getByRole('link', { name: 'Phones', exact: true })).toBeVisible();
  await expect(banner.getByRole('button', { name: 'Menu' })).toBeHidden();
});

test('the home page shows the latest phones without adding articles', async ({ page }) => {
  await page.goto('/');
  const strip = page.getByRole('region', { name: 'Latest phones' });
  await expect(strip.getByRole('heading', { level: 3 })).toHaveCount(PUBLISHED.length);
  await expect(strip.getByRole('link', { name: 'All phones' })).toHaveAttribute('href', '/phones');
  // The stories stay the page's only articles.
  await expect(page.locator('main article')).toHaveCount(6);
});

test('phone pages hydrate without errors', async ({ page }) => {
  // A hydration mismatch (React error #418) makes React discard the server HTML (ADR-015).
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const path of ['/phones', '/phones/brand/samsung', ULTRA]) {
    await page.goto(path);
    await expect(page.getByRole('button', { name: 'Dark theme' })).toHaveAttribute('aria-pressed', /^(true|false)$/);
    // The page content hydrates in a second, low-priority pass; let it finish.
    await page.evaluate(() => new Promise((resolve) => requestIdleCallback(() => resolve(null))));
  }
  expect(errors).toEqual([]);
});

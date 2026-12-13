import { expect, test, type Page } from '@playwright/test';

/**
 * Laptop pages, listings, share cards and the sitemap (ADR-021), mirroring
 * phones.spec.ts. Assumes the deterministic seed (prisma/seed-laptops.ts via
 * prisma/seed.ts): three published laptops, the draft `lenovo-legion-5i-gen-9`,
 * and, on a local database (as in CI), four approved reader reviews of the
 * MacBook Air plus a rejected one.
 */

// Scroll motion must never be what makes content visible; check the pages as reduced-motion readers get them.
test.use({ contextOptions: { reducedMotion: 'reduce' } });

const ZENBOOK = '/laptops/asus-zenbook-14-oled-ux3405';
const AIR = '/laptops/apple-macbook-air-13-m3';
/** Newest launch first: the XPS (June 2024), the Air (March 2024), the Zenbook (January 2024). */
const PUBLISHED = ['/laptops/dell-xps-13-9345', AIR, ZENBOOK];
const DRAFT = '/laptops/lenovo-legion-5i-gen-9';

interface JsonLdNode {
  '@type'?: string;
  name?: string;
  review?: { reviewRating?: { ratingValue?: number; bestRating?: number } };
  aggregateRating?: { ratingCount?: number; reviewCount?: number; bestRating?: number };
  offers?: unknown;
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

test('/laptops lists every published laptop, newest launch first, and not the draft', async ({ page }) => {
  const response = await page.goto('/laptops');
  expect(response?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Laptops: specs, prices and reviews');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/laptops$/);

  expect(await cardLinks(page, 'All laptops, newest first')).toEqual(PUBLISHED);
  expect(await page.content()).not.toContain('lenovo-legion');
  // No phone card on the laptop listing, and no laptop in the phone section.
  expect(await page.content()).not.toContain('/phones/samsung');

  const brands = page.getByRole('navigation', { name: 'Laptop brands' });
  await expect(brands.getByRole('link', { name: /^All laptops/ })).toHaveAttribute('aria-current', 'page');
  await expect(brands.getByRole('link', { name: /^Dell/ })).toHaveAttribute('href', '/laptops/brand/dell');
  await expect(brands.getByRole('link', { name: /^Lenovo/ })).toHaveCount(0);

  await expect(page.getByRole('navigation', { name: 'Pagination' })).toHaveCount(0);
  const types = (await jsonLdNodes(page)).map((node) => node['@type']);
  expect(types).toEqual(expect.arrayContaining(['BreadcrumbList', 'CollectionPage']));
});

test('phones and laptops never mix: /phones shows no laptop and a laptop slug is not a phone', async ({
  page,
  request,
}) => {
  await page.goto('/phones');
  expect(await page.content()).not.toContain('/laptops/');
  expect((await request.get('/phones/asus-zenbook-14-oled-ux3405')).status()).toBe(404);
  expect((await request.get('/laptops/samsung-galaxy-s23-ultra')).status()).toBe(404);
});

test('listing pages have one URL each and unknown laptops or brands are real 404s', async ({ page, request }) => {
  const first = await request.get('/laptops/page/1', { maxRedirects: 0 });
  expect(first.status()).toBe(308);
  expect(first.headers()['location']).toMatch(/\/laptops$/);

  for (const path of [
    DRAFT,
    '/laptops/no-such-laptop',
    '/laptops/brand/lenovo',
    '/laptops/brand/nobody',
    '/laptops/page/2',
  ]) {
    expect((await page.goto(path))?.status(), path).toBe(404);
  }
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});

test('a brand hub lists only that brand and links back to all laptops', async ({ page }) => {
  await page.goto('/laptops');
  await page
    .getByRole('navigation', { name: 'Laptop brands' })
    .getByRole('link', { name: /^Apple/ })
    .click();
  await expect(page).toHaveURL(/\/laptops\/brand\/apple$/);

  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Apple laptops');
  const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(crumbs.getByRole('link', { name: 'Laptops', exact: true })).toHaveAttribute('href', '/laptops');
  await expect(crumbs.locator('[aria-current="page"]')).toHaveText('Apple');

  expect(await cardLinks(page, 'Apple laptops')).toEqual([AIR]);
  const types = (await jsonLdNodes(page)).map((node) => node['@type']);
  expect(types).toEqual(expect.arrayContaining(['BreadcrumbList', 'CollectionPage']));
});

test('a laptop page has one h1, breadcrumbs, a canonical, the spec table and Product structured data', async ({
  page,
}) => {
  const response = await page.goto(AIR);
  expect(response?.status()).toBe(200);
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('MacBook Air 13 (M3)');
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/laptops\/apple-macbook-air-13-m3$/);
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{20,}/);

  const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
  await expect(crumbs.getByRole('link', { name: 'Laptops', exact: true })).toHaveAttribute('href', '/laptops');
  await expect(crumbs.getByRole('link', { name: 'Apple', exact: true })).toHaveAttribute(
    'href',
    '/laptops/brand/apple',
  );

  // The laptop sections: key figures instead of camera bubbles, a design section with ports, laptop spec groups.
  await expect(page.getByRole('list', { name: 'Key figures' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Rear cameras' })).toHaveCount(0);
  const specs = page.locator('#specs');
  await expect(specs.locator('table').first()).toBeVisible();
  await expect(specs.locator('th[scope="row"]', { hasText: 'Processor' }).first()).toBeVisible();
  await expect(specs).toContainText('Apple M3');
  await expect(specs.locator('#specs-ports')).toBeVisible();
  await expect(page.locator('#design')).toContainText('Design and ports');
  await expect(page.locator('#spec-story')).toContainText('in numbers');
  await expect(page.locator('#review')).toContainText('Keyboard and trackpad');

  const nodes = await jsonLdNodes(page);
  const product = nodes.find((node) => node['@type'] === 'Product');
  expect(product?.name).toBe('Apple MacBook Air 13 (M3)');
  expect(product?.review?.reviewRating).toMatchObject({ ratingValue: 8.9, bestRating: 10 });
  expect(product?.offers).toBeUndefined();
  // The seed writes reader reviews only to a local database: four approved, one rejected (not counted).
  const rated = await page.locator('#reader-reviews').getByRole('list', { name: 'Ratings by stars' }).count();
  if (rated > 0) {
    expect(product?.aggregateRating).toMatchObject({ ratingCount: 4, reviewCount: 4, bestRating: 5 });
  } else {
    expect(product?.aggregateRating).toBeUndefined();
  }
  expect(nodes.map((node) => node['@type'])).toContain('BreadcrumbList');
});

test('a laptop page shows configurations with their chip and the review form', async ({ page }) => {
  await page.goto(ZENBOOK);
  const prices = page.locator('#prices');
  await expect(prices).toContainText('Configuration');
  await expect(prices).toContainText('Core Ultra 7 155H · 16 GB + 1 TB');
  await expect(prices).toContainText('₹1,29,990');
  await expect(page.getByRole('form', { name: 'Write a review' })).toBeVisible();
  await expect(page.locator('#questions')).toContainText(
    'Does the ASUS Zenbook 14 OLED (UX3405) have a dedicated graphics card?',
  );
});

test('a laptop page shares its own generated PNG card', async ({ page, request }) => {
  await page.goto(ZENBOOK);
  const image = await page.locator('meta[property="og:image"]').first().getAttribute('content');
  expect(image).toMatch(/\/laptops\/asus-zenbook-14-oled-ux3405\/opengraph-image/);
  await expect(page.locator('meta[property="og:image:alt"]').first()).toHaveAttribute('content', /laptop/);
  const url = new URL(image ?? '');
  const response = await request.get(`${url.pathname}${url.search}`);
  expect(response.status()).toBe(200);
  expect(response.headers()['content-type']).toBe('image/png');
  expect(response.headers()['cache-control']).toMatch(/s-maxage=3600/);

  // An unknown slug and the draft redirect to the site-wide card.
  for (const laptop of ['/laptops/no-such-laptop', DRAFT]) {
    const path = `${url.pathname.replace(ZENBOOK, laptop)}${url.search}`;
    const redirected = await request.get(path, { maxRedirects: 0 });
    expect(redirected.status(), path).toBe(307);
    expect(redirected.headers()['location'], path).toMatch(/\/opengraph-image$/);
  }
});

test('the sitemap lists laptops, brand hubs and /laptops, and never the draft', async ({ request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const path of ['/laptops', '/laptops/brand/apple', '/laptops/brand/dell', '/laptops/brand/asus', ...PUBLISHED]) {
    expect(sitemap, path).toContain(`${path}</loc>`);
  }
  expect(sitemap).not.toContain(`${DRAFT}</loc>`);
  expect(sitemap).not.toContain('/laptops/brand/lenovo</loc>');
  // Phones are still there.
  expect(sitemap).toContain('/phones/samsung-galaxy-s23-ultra</loc>');
});

test('laptop pages are cacheable, carry security headers and load one stylesheet', async ({ request }) => {
  for (const path of ['/laptops', '/laptops/brand/apple', ZENBOOK]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const headers = response.headers();
    expect(headers['cache-control'], path).toMatch(/s-maxage=3600/);
    expect(headers['content-security-policy'], path).toContain("frame-ancestors 'none'");
    expect(headers['x-content-type-options'], path).toBe('nosniff');
    // One stylesheet, like every public page (ADR-017): the laptop partial lives in the global sheet.
    expect((await response.text()).match(/<link rel="stylesheet"/g), path).toHaveLength(1);
  }
});

test('the header links to Laptops and marks it current on laptop pages', async ({ page, isMobile }) => {
  await page.goto(ZENBOOK);
  if (isMobile) await page.getByRole('button', { name: 'Menu' }).click();
  const nav = isMobile ? page.locator('#mobile-menu') : page.getByRole('banner');
  const link = nav.getByRole('link', { name: 'Laptops', exact: true });
  await expect(link).toHaveAttribute('href', '/laptops');
  await expect(link).toHaveAttribute('aria-current', 'page');
  await expect(nav.getByRole('link', { name: 'Phones', exact: true })).not.toHaveAttribute('aria-current', 'page');
  await expect(page.getByRole('contentinfo').getByRole('link', { name: 'Laptops', exact: true })).toHaveAttribute(
    'href',
    '/laptops',
  );
});

test('the home page shows the latest laptops under the phones without adding articles', async ({ page }) => {
  await page.goto('/');
  const strip = page.getByRole('region', { name: 'Latest laptops' });
  await expect(strip.getByRole('heading', { level: 3 })).toHaveCount(PUBLISHED.length);
  await expect(strip.getByRole('link', { name: 'All laptops' })).toHaveAttribute('href', '/laptops');
  await expect(page.getByRole('region', { name: 'Latest phones' })).toBeVisible();
  await expect(page.locator('main article')).toHaveCount(6);
});

test('laptop pages hydrate without errors', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const path of ['/laptops', '/laptops/brand/apple', ZENBOOK]) {
    await page.goto(path);
    await expect(page.getByRole('button', { name: 'Dark theme' })).toHaveAttribute('aria-pressed', /^(true|false)$/);
    await page.evaluate(() => new Promise((resolve) => requestIdleCallback(() => resolve(null))));
  }
  expect(errors).toEqual([]);
});

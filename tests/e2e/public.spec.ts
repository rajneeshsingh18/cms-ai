import { expect, test } from '@playwright/test';

/** Critical reader journeys. Assumes the deterministic seed (prisma/seed.ts). */

test('home page lists posts and links to an article', async ({ page }) => {
  const response = await page.goto('/');
  expect(response?.status()).toBe(200);
  await expect(page).toHaveTitle(/My AI Blog/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  const cards = page.locator('main article');
  await expect(cards).toHaveCount(6);

  const firstLink = cards.first().getByRole('link');
  const title = (await firstLink.textContent())?.trim() ?? '';
  await firstLink.click();
  await expect(page).toHaveURL(/\/blog\//);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
});

test('article page has SEO metadata, structured data and one h1', async ({ page }) => {
  await page.goto('/blog/what-actually-moves-lcp-on-mobile');
  await expect(page.locator('h1')).toHaveCount(1);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
    'href',
    /\/blog\/what-actually-moves-lcp-on-mobile$/,
  );
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article');
  await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /.{20,}/);

  const jsonLd = await page.locator('script[type="application/ld+json"]').first().textContent();
  const data = JSON.parse(jsonLd ?? '[]') as { '@type': string }[];
  expect(data.map((item) => item['@type'])).toContain('BlogPosting');

  // The hero is the LCP element: it must be eagerly loaded with high priority.
  const hero = page.locator('article header img').first();
  await expect(hero).toHaveAttribute('fetchpriority', 'high');
  // Body images are lazy, CDN-resized and have intrinsic dimensions (no layout shift).
  const bodyImage = page.locator('article .prose img').first();
  await expect(bodyImage).toHaveAttribute('loading', 'lazy');
  await expect(bodyImage).toHaveAttribute('src', /f_auto,c_limit,w_\d+/);
  await expect(bodyImage).toHaveAttribute('width', /\d+/);
});

test('tag pages and the topic index work', async ({ page }) => {
  await page.goto('/topic');
  await page.getByRole('link', { name: /^react/ }).click();
  await expect(page).toHaveURL(/\/tags\/react$/);
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('react');
  await expect(page.locator('main article').first()).toBeVisible();
});

test('pagination uses static /page/N URLs and redirects the legacy query string', async ({ page }) => {
  await page.goto('/?page=2');
  await expect(page).toHaveURL(/\/page\/2/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('page 2');
  await page.getByRole('link', { name: 'Previous' }).click();
  await expect(page).toHaveURL(/\/$/);
});

test('unknown content returns a real 404', async ({ page }) => {
  expect((await page.goto('/blog/does-not-exist'))?.status()).toBe(404);
  expect((await page.goto('/tags/no-such-tag'))?.status()).toBe(404);
  expect((await page.goto('/page/999'))?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
});

test('skip link moves focus to the main content', async ({ page, isMobile }) => {
  test.skip(isMobile, 'keyboard navigation is a desktop concern');
  await page.goto('/');
  await page.keyboard.press('Tab');
  const skip = page.getByRole('link', { name: 'Skip to content' });
  await expect(skip).toBeFocused();
  await skip.press('Enter');
  await expect(page.locator('#main')).toBeFocused();
});

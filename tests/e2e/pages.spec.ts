import { expect, test } from '@playwright/test';

/** Journeys added with the redesign. Assumes the deterministic seed (prisma/seed.ts) and the ContactMessage table. */

test('contact form explains what to fix, then sends', async ({ page }) => {
  // The form allows 3 messages per sender in 10 minutes. next start has no proxy in front, so Next keeps
  // this header and the limiter keys on it: each run gets its own sender instead of sharing the loopback one.
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': `203.0.113.${1 + Math.floor(Math.random() * 250)}` });
  await page.goto('/contact');
  await expect(page.getByRole('heading', { level: 1, name: 'Contact' })).toBeVisible();

  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByText('Some fields need attention. Fix them and send again.')).toBeVisible();
  // Focus moves to the first field that needs fixing.
  await expect(page.getByLabel('Your name')).toBeFocused();
  await expect(page.getByLabel('Your name')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.getByText('Enter your name.')).toBeVisible();

  await page.getByLabel('Your name').fill('E2E Reader');
  await page.getByLabel('Email address').fill('reader@example.com');
  await page.getByLabel('What is it about?').selectOption('review');
  await page.getByLabel('Message').fill('Please compare the Galaxy A56 with the Nord CE5 for battery life.');
  await page.getByRole('button', { name: 'Send message' }).click();

  await expect(page.getByRole('heading', { name: 'Message sent' })).toBeVisible();
  await page.getByRole('button', { name: 'Send another message' }).click();
  await expect(page.getByLabel('Your name')).toHaveValue('');
});

test('search finds posts by title and says when nothing matches', async ({ page }) => {
  await page.goto('/search');
  await expect(page).toHaveTitle(/Search/);
  const field = page.getByRole('searchbox', { name: 'Search articles' });
  await field.fill('lighthouse');
  await field.press('Enter');
  await expect(page).toHaveURL(/\/search\?q=lighthouse$/);
  await expect(page.getByRole('heading', { name: /stor(y|ies) match/ })).toBeVisible();
  await expect(page.locator('main article').first()).toBeVisible();

  await page.goto('/search?q=zzzz-no-such-phone');
  await expect(page.getByRole('heading', { name: 'No stories match “zzzz-no-such-phone”' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Or browse a topic' })).toBeVisible();
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});

test('article table of contents links to real section anchors', async ({ page, isMobile }) => {
  await page.goto('/blog/what-actually-moves-lcp-on-mobile');
  const contents = isMobile
    ? page.getByRole('navigation', { name: 'Contents' })
    : page.getByRole('navigation', { name: 'In this article' });
  if (isMobile) await page.getByText('Contents', { exact: false }).first().click();
  const firstLink = contents.getByRole('link').first();
  const href = await firstLink.getAttribute('href');
  expect(href).toMatch(/^#[a-z0-9-]+$/);
  await expect(page.locator(`h2${href}`)).toHaveCount(1);
  await firstLink.click();
  await expect(page).toHaveURL(new RegExp(`${href}$`));
});

test('legal pages are reachable from the footer', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('contentinfo').getByRole('link', { name: 'Terms and conditions' }).click();
  await expect(page).toHaveURL(/\/terms$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Terms and conditions' })).toBeVisible();
  await expect(page.getByText(/Last updated/)).toBeVisible();

  await page.getByRole('contentinfo').getByRole('link', { name: 'Privacy policy' }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Privacy policy' })).toBeVisible();
});

test('mobile menu opens, navigates and closes', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'the menu button only exists below the md breakpoint');
  await page.goto('/');
  const menu = page.getByRole('button', { name: 'Menu' });
  await expect(menu).toHaveAttribute('aria-expanded', 'false');
  await menu.click();
  await expect(menu).toHaveAttribute('aria-expanded', 'true');
  await page.locator('#mobile-menu').getByRole('link', { name: 'Contact' }).click();
  await expect(page).toHaveURL(/\/contact$/);
  await expect(page.locator('#mobile-menu')).toHaveCount(0);
});

test('new pages are in the sitemap; search and the inbox are not crawlable', async ({ request }) => {
  const sitemap = await (await request.get('/sitemap.xml')).text();
  for (const path of ['/contact', '/terms', '/privacy']) expect(sitemap).toContain(`${path}</loc>`);
  expect(sitemap).not.toContain('/search');
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Disallow: /search');
  expect(robots).toContain('Disallow: /messages');
});

test('theme follows the system, then remembers the reader’s choice', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/');
  const html = page.locator('html');
  await expect(html).toHaveAttribute('data-theme', 'dark');
  const toggle = page.getByRole('button', { name: 'Dark theme' });
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');

  await toggle.click();
  await expect(html).toHaveAttribute('data-theme', 'light');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await expect(page.locator('[data-site="public"]')).toHaveCSS('background-color', 'rgb(255, 255, 255)');

  // The stored choice wins over the system setting on the next page load.
  await page.goto('/about');
  await expect(html).toHaveAttribute('data-theme', 'light');
});

test('public pages hydrate without errors', async ({ page }) => {
  // A hydration mismatch (React error #418) makes React discard the server HTML
  // and re-render the whole page in the browser (ADR-015).
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  for (const path of ['/', '/blog/what-actually-moves-lcp-on-mobile', '/about', '/contact']) {
    await page.goto(path);
    await expect(page.getByRole('button', { name: 'Dark theme' })).toHaveAttribute('aria-pressed', /^(true|false)$/);
    // The page content hydrates in a second, low-priority pass; let it finish.
    await page.evaluate(() => new Promise((resolve) => requestIdleCallback(() => resolve(null))));
  }
  expect(errors).toEqual([]);
});

test('the theme survives React re-rendering the page on the client', async ({ page }) => {
  // Browser extensions edit the DOM before React loads. React then reports a
  // hydration mismatch, re-renders the page and strips the attributes it did not
  // set from <html>, data-theme included. Simulate that with an unknown element.
  await page.addInitScript(() => {
    new MutationObserver((_records, observer) => {
      const header = document.querySelector('header');
      if (!header) return;
      header.prepend(document.createElement('extension-badge'));
      observer.disconnect();
    }).observe(document, { childList: true, subtree: true });
  });
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('/about');

  await expect.poll(() => errors.some((message) => message.includes('418'))).toBe(true);
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('button', { name: 'Dark theme' })).toHaveAttribute('aria-pressed', 'true');
});

test('teardown: pick a part, read about it, reassemble', async ({ page }) => {
  await page.goto('/');
  const section = page.getByRole('region', { name: 'What’s inside a smartphone' });
  await expect(section.getByRole('img', { name: /Exploded view of a smartphone/ })).toBeVisible();

  const battery = section.getByRole('button', { name: /Battery/ });
  await battery.click();
  await expect(battery).toHaveAttribute('aria-pressed', 'true');
  await expect(section.getByRole('heading', { level: 3, name: 'Battery' })).toBeVisible();
  await expect(section.getByRole('link', { name: 'Reviews that test the battery' })).toHaveAttribute(
    'href',
    '/search?q=battery',
  );

  await section.getByRole('button', { name: 'Put it back together' }).click();
  await expect(section.getByRole('button', { name: 'Take it apart' })).toBeVisible();
  await expect(section.locator('.td-figure')).toHaveAttribute('data-exploded', 'false');
  // The homepage still lists exactly one page of stories; the teardown adds no <article>.
  await expect(page.locator('main article')).toHaveCount(6);
});

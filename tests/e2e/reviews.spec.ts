import { expect, test, type Locator, type Page, type Route } from '@playwright/test';

/**
 * The reader-review form (ADR-020): a normal send, validation with and without
 * JavaScript, and what a failed send leaves on screen. Only the sends in
 * "a failed send can be sent again" and "a review is received" reach the
 * server; each stores one pending review, which the page never shows or counts.
 */

const PAGE = '/phones/samsung-galaxy-s23-ultra';
const SEND_FAILED =
  'Your review could not be sent. Your text is still here: check your connection, then send it again.';
const PAGE_UPDATED =
  'This page has been updated since you opened it, so your review could not be sent. Copy your text, reload the page, then paste it back and send it.';
const NEEDS_ATTENTION = 'Some fields need attention. Fix them and send your review again.';
const BODY = 'Battery easily lasts a full day and the zoom camera is superb.';

async function openForm(page: Page): Promise<Locator> {
  // next start has no proxy in front, so Next keeps this header and the limiter keys on it:
  // one bucket per test, whatever else runs at the same time.
  await page.setExtraHTTPHeaders({ 'x-forwarded-for': `198.51.100.${1 + Math.floor(Math.random() * 250)}` });
  await page.goto(PAGE);
  const form = page.getByRole('form', { name: 'Write a review' });
  await form.scrollIntoViewIfNeeded();
  // Before hydration a click sends the no-JavaScript POST, which has no Next-Action header.
  await expect
    .poll(() => form.evaluate((element) => Object.keys(element).some((key) => key.startsWith('__reactProps$'))))
    .toBe(true);
  return form;
}

async function fillReview(page: Page, body = BODY): Promise<void> {
  await page.locator('label[for="rr-rating-4"]').click();
  await page.locator('#rr-title').fill('Great zoom');
  await page.locator('#rr-body').fill(body);
  await page.locator('#rr-name').fill('Asha');
}

/** Handles only the Server Action POST to the page; page loads and RSC requests pass through. */
async function onAction(page: Page, handle: (route: Route) => Promise<void>): Promise<void> {
  await page.route(
    (url) => url.pathname === PAGE,
    async (route) => {
      const request = route.request();
      if (request.method() === 'POST' && request.headers()['next-action']) await handle(route);
      else await route.continue();
    },
  );
}

async function expectTextKept(page: Page, body = BODY): Promise<void> {
  await expect(page.locator('#rr-rating-4')).toBeChecked();
  await expect(page.locator('#rr-title')).toHaveValue('Great zoom');
  await expect(page.locator('#rr-body')).toHaveValue(body);
  await expect(page.locator('#rr-name')).toHaveValue('Asha');
  await expect(page.locator('#rr-website')).toHaveValue('');
  // The page's error boundary did not take over.
  await expect(page.getByRole('form', { name: 'Write a review' })).toBeVisible();
}

test('a review is received, and a short one is sent back with its fields kept', async ({ page }) => {
  await openForm(page);
  await fillReview(page, 'Too short');
  await page.getByRole('button', { name: 'Send review' }).click();
  await expect(page.getByText(NEEDS_ATTENTION)).toBeVisible();
  await expect(page.locator('#rr-body')).toBeFocused();
  await expectTextKept(page, 'Too short');

  await page.locator('#rr-body').fill(BODY);
  await page.getByRole('button', { name: 'Send review' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Review received' })).toBeFocused();
  await expect(page.getByRole('form', { name: 'Write a review' })).toHaveCount(0);
  await expect(page.getByText(SEND_FAILED)).toHaveCount(0);
});

test('a send that never reaches the server keeps the text and says so', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await openForm(page);
  const phoneId = await page.locator('input[name="phoneId"]').inputValue();
  await fillReview(page);
  let posts = 0;
  await onAction(page, async (route) => {
    posts += 1;
    await route.abort('internetdisconnected');
  });

  await page.getByRole('button', { name: 'Send review' }).click();
  await expect(page.getByText(SEND_FAILED)).toBeFocused();
  await expectTextKept(page);
  await expect(page.locator('input[name="phoneId"]')).toHaveValue(phoneId);
  await expect(page.getByRole('button', { name: 'Send review' })).not.toHaveAttribute('aria-disabled', /.*/);
  expect(posts).toBe(1);
  expect(errors).toEqual([]);
});

test('text typed while a send is failing is kept', async ({ page }) => {
  await openForm(page);
  await fillReview(page);
  let release = (): void => undefined;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  await onAction(page, async (route) => {
    await held;
    await route.abort('connectionreset');
  });

  await page.getByRole('button', { name: 'Send review' }).click();
  await expect(page.getByRole('button', { name: 'Sending…' })).toBeVisible();
  await page.locator('#rr-body').fill(`${BODY} Edited while sending.`);
  await page.locator('label[for="rr-rating-2"]').click();
  release();

  await expect(page.getByText(SEND_FAILED)).toBeFocused();
  await expect(page.locator('#rr-body')).toHaveValue(`${BODY} Edited while sending.`);
  await expect(page.locator('#rr-rating-2')).toBeChecked();
});

for (const [name, reply] of [
  ['a proxy error page', { status: 502, contentType: 'text/html', body: '<!doctype html><title>Bad gateway</title>' }],
  [
    'a Wi-Fi sign-in page',
    { status: 200, contentType: 'text/html', body: '<!doctype html><title>Wi-Fi sign-in</title>' },
  ],
] as const) {
  test(`a send answered by ${name} keeps the text`, async ({ page }) => {
    await openForm(page);
    await fillReview(page);
    await onAction(page, (route) => route.fulfill(reply));
    await page.getByRole('button', { name: 'Send review' }).click();
    await expect(page.getByText(SEND_FAILED)).toBeFocused();
    await expectTextKept(page);
  });
}

test('a send to an action that a deploy replaced asks the reader to reload', async ({ page }) => {
  await openForm(page);
  await fillReview(page);
  await onAction(page, (route) =>
    route.fulfill({
      status: 404,
      headers: { 'x-nextjs-action-not-found': '1' },
      contentType: 'text/plain',
      body: 'Server action not found.',
    }),
  );
  await page.getByRole('button', { name: 'Send review' }).click();
  await expect(page.getByText(PAGE_UPDATED)).toBeFocused();
  await expect(page.getByText(SEND_FAILED)).toHaveCount(0);
  await expectTextKept(page);
});

test('a failed send can be sent again, and then goes through', async ({ page }) => {
  await openForm(page);
  await fillReview(page);
  let posts = 0;
  await onAction(page, async (route) => {
    posts += 1;
    await route.abort('internetdisconnected');
  });

  const send = page.getByRole('button', { name: 'Send review' });
  await send.click();
  await expect(page.getByText(SEND_FAILED)).toBeFocused();
  // The form that replaced the failed one has its own, working action queue.
  await send.click();
  await expect.poll(() => posts).toBe(2);
  await expect(page.getByText(SEND_FAILED)).toBeFocused();
  await expectTextKept(page);

  await page.unrouteAll({ behavior: 'wait' });
  await send.click();
  await expect(page.getByRole('status').filter({ hasText: 'Review received' })).toBeFocused();
});

test.describe('without JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('the form posts and comes back with errors and the text kept', async ({ page }) => {
    await page.goto(PAGE);
    await page.locator('label[for="rr-rating-4"]').click();
    await page.locator('#rr-body').fill('Too short');
    await page.locator('#rr-name').fill('Asha');
    await page.getByRole('button', { name: 'Send review' }).click();
    await expect(page.getByText(NEEDS_ATTENTION)).toBeVisible();
    await expect(page.locator('#rr-body')).toHaveValue('Too short');
    await expect(page.locator('#rr-name')).toHaveValue('Asha');
    await expect(page.locator('#rr-rating-4')).toBeChecked();
    await expect(page.locator('#rr-body-error')).toBeVisible();
  });
});

test('hovering a lower star previews that rating', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Hover needs a mouse.');
  const form = await openForm(page);
  await page.locator('label[for="rr-rating-4"]').click();
  const filled = (): Promise<boolean[]> =>
    form
      .locator('.rr-star-icon')
      .evaluateAll((icons) => icons.map((icon) => getComputedStyle(icon).fill !== 'rgba(0, 0, 0, 0)'));

  await page.locator('label[for="rr-rating-2"]').hover();
  await expect.poll(filled).toEqual([true, true, false, false, false]);
  await page.mouse.move(0, 0);
  await expect.poll(filled).toEqual([true, true, true, true, false]);
});

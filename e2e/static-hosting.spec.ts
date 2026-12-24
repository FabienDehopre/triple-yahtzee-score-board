import { expect, test } from '@playwright/test';

test('load the app without a missing file', async ({ page }) => {
  const failures: string[] = [];
  page.on('response', (response) => {
    if (response.status() >= 400) {
      failures.push(`${response.status()} ${response.url()}`);
    }
  });

  await page.goto('/');

  await expect(page.getByRole('heading', { name: 'Triple Yahtzee' })).toBeVisible();
  await expect(page.getByText('Score Board')).toBeVisible();
  expect(failures).toEqual([]);
});

test('answer an unknown URL with a 404 that is not cached', async ({ request }) => {
  const response = await request.get('/does-not-exist');

  expect(response.status()).toBe(404);
  expect(response.headers()['cache-control']).toBe('no-store');
});

test('let browsers cache hashed assets but revalidate the rest', async ({ page, request }) => {
  const document = await page.goto('/');
  const script = await page.locator('script[type="module"]').getAttribute('src');
  const stylesheet = await page.locator('link[rel="stylesheet"]').getAttribute('href');

  const scriptResponse = await request.get(`/${script}`);
  const stylesheetResponse = await request.get(`/${stylesheet}`);
  const translations = await request.get('/i18n/en.json');

  expect(document?.headers()['cache-control']).toBe('public, max-age=0, must-revalidate');
  expect(translations.headers()['cache-control']).toBe('public, max-age=0, must-revalidate');
  expect(scriptResponse.headers()['cache-control']).toBe('public, max-age=31536000, immutable');
  expect(stylesheetResponse.headers()['cache-control']).toBe('public, max-age=31536000, immutable');
});

test('send an issue report to the worker with the settings of the build', async ({ page }) => {
  await page.route('https://challenges.cloudflare.com/turnstile/**', (route) =>
    route.fulfill({
      contentType: 'text/javascript',
      body: `window.turnstile = {
        render: (container, { sitekey, callback }) => {
          setTimeout(() => callback('token for ' + sitekey));
          return 'widget';
        },
        reset: () => {},
        remove: () => {},
      };`,
    })
  );
  await page.route('https://*.workers.dev/report', (route) =>
    route.fulfill({
      status: 201,
      contentType: 'application/json',
      body: JSON.stringify({ url: 'https://github.com/FabienDehopre/triple-yahtzee-score-board/issues/99', issueNumber: 99 }),
    })
  );
  const report = page.waitForRequest((request) => request.method() === 'POST');

  await page.goto('/');
  await page.getByTestId('report-issue-fab').click();
  await page.getByLabel(/title/i).fill('Dice roll shows wrong score');
  await page.getByLabel(/description/i).fill('When I roll five 6s, the score should be 150.');
  await page.getByRole('button', { name: /submit/i }).click();

  const request = await report;
  expect(new URL(request.url()).hostname).toMatch(/\.workers\.dev$/);
  expect(request.postDataJSON()).toMatchObject({
    turnstileToken: expect.stringMatching(/^token for 0x\w+$/),
    gameState: { diagnostics: { appVersion: expect.stringMatching(/^[\da-f]{40}$/) } },
  });
  await expect(page.getByTestId('toast')).toHaveClass(/bg-green/);
});

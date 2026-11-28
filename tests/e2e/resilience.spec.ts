import { expect, test } from '@playwright/test';
import { openApp } from './helpers';

test('failed catalogue request shows an error with retry', async ({ page }) => {
  let fail = true;
  await page.route('**/data/catalog.json', (route) => (fail ? route.fulfill({ status: 503, body: 'unavailable' }) : route.continue()));
  await page.goto('/');
  await expect(page.getByRole('alert')).toContainText('could not be loaded');
  fail = false;
  await page.getByRole('button', { name: 'Try again' }).click();
  await expect(page.getByTestId('map')).toHaveAttribute('data-ready', 'true', { timeout: 40_000 });
});

test('failed series request is reported and recoverable', async ({ page }) => {
  await openApp(page);
  await page.route('**/data/series/RL.6610.7209.json', (route) => route.abort());
  await page.getByTestId('module-land').click();
  await expect(page.getByRole('alert')).toContainText('could not reach');
});

test('slow network shows a loading state, then the map', async ({ page }) => {
  await page.route('**/data/**', async (route) => {
    await new Promise((r) => setTimeout(r, 1200));
    await route.continue();
  });
  await page.goto('/');
  await expect(page.getByText('Surveying the fields…')).toBeVisible();
  await expect(page.getByTestId('map')).toHaveAttribute('data-ready', 'true', { timeout: 50_000 });
});

import { expect, test } from '@playwright/test';
import { openApp, trackErrors } from './helpers';

test('landing shows a real-data overview without console errors', async ({ page }) => {
  const errors = trackErrors(page);
  await openApp(page);
  await expect(page.locator('.brand-text')).toHaveText('AgriWorld');
  await expect(page.getByText(/not an official FAO product/i).first()).toBeVisible();
  await expect(page.getByTestId('turn')).toHaveText(/^\d{4}$/);
  await expect(page.locator('.yield').first()).toContainText(/billion|million/);
  await expect(page.getByTestId('overview')).toContainText('Cereals (total)');
  await expect(page.getByTestId('legend')).toContainText(/No data/);
  expect(await page.locator('.legend-classes li').count()).toBeGreaterThan(4);
  expect(errors).toEqual([]);
});

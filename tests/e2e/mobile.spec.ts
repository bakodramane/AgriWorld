import { expect, test } from '@playwright/test';
import { openApp } from './helpers';

test('mobile layout: module strip, collapsed legend and bottom sheet', async ({ page }) => {
  await openApp(page);
  await expect(page.getByTestId('module-livestock')).toBeVisible();
  await expect(page.locator('.legend.collapsed')).toBeVisible();
  const handle = page.locator('.sheet-handle');
  await expect(handle).toBeVisible();
  await handle.click();
  await expect(page.getByTestId('overview')).toBeVisible();
  await page.getByTestId('module-livestock').click();
  await expect(page.getByTestId('turn')).toHaveText(/^\d{4}$/);
  const scroll = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth);
  expect(scroll).toBe(true);
});

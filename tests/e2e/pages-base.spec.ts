import { expect, test } from '@playwright/test';

test('works under the GitHub Pages sub-path with deep links', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/AgriWorld/?m=land&l=forest_share&a=21');
  await expect(page.getByTestId('map')).toHaveAttribute('data-ready', 'true', { timeout: 40_000 });
  await expect(page.getByTestId('profile').locator('h2')).toHaveText('Brazil');
  expect(errors).toEqual([]);
});

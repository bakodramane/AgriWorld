import { expect, type Page } from '@playwright/test';

export function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  page.on('pageerror', (e) => errors.push(e.message));
  return errors;
}

export async function openApp(page: Page, query = '') {
  await page.goto(`/${query}`);
  await expect(page.getByTestId('map')).toHaveAttribute('data-ready', 'true', { timeout: 40_000 });
  await expect(page.getByTestId('legend').locator('.legend-classes li').first()).toBeAttached();
}

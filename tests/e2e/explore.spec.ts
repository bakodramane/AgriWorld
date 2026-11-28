import { expect, test } from '@playwright/test';
import { openApp, trackErrors } from './helpers';

test('switching module and indicator updates legend, period and URL', async ({ page }) => {
  await openApp(page);
  await page.getByTestId('module-food_security').click();
  await expect(page.getByTestId('lens-pou')).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByTestId('legend')).toContainText('Prevalence of undernourishment');
  await expect(page.getByTestId('turn')).toHaveText(/^\d{4}-\d{4}$/); // three-year average periods
  await expect(page.getByTestId('legend')).toContainText('Below published threshold');
  await expect(page).toHaveURL(/l=pou/);
});

test('commodity and year selection, and the time machine', async ({ page }) => {
  await openApp(page, '?m=crops&l=crop_production');
  await page.getByTestId('commodity-maize').click();
  await expect(page.getByTestId('legend')).toContainText('Maize');
  const slider = page.getByTestId('year-slider');
  await slider.focus();
  await slider.press('Home');
  await expect(page.getByTestId('turn')).toHaveText('1961');
  await page.getByTestId('play').click();
  await expect(page.getByTestId('turn')).not.toHaveText('1961', { timeout: 10_000 });
  await page.getByTestId('play').click();
  await expect(page).toHaveURL(/p=19\d\d/);
});

test('search selects a country and opens its profile', async ({ page }) => {
  await openApp(page);
  await page.keyboard.press('/');
  await page.keyboard.type('Burkina');
  await page.keyboard.press('Enter');
  const profile = page.getByTestId('profile');
  await expect(profile.locator('h2')).toHaveText('Burkina Faso');
  await expect(profile).toContainText('Key figures');
  await expect(profile).toContainText(/World rank \d+ of \d+/);
  await expect(profile).toContainText('Agricultural census');
  await expect(page).toHaveURL(/a=233/);
});

test('deep-linked profile in French with flags and periods', async ({ page }) => {
  await openApp(page, '?m=food_security&l=pou&a=226&lang=fr');
  const profile = page.getByTestId('profile');
  await expect(profile.locator('h2')).toHaveText('Ouganda');
  await expect(profile).toContainText('Chiffres clés');
  await expect(profile.locator('.flag').first()).toBeVisible();
  await expect(page.locator('.topbar')).toContainText('Classements');
});

test('compare two countries with a chart and a common-period table', async ({ page }) => {
  await openApp(page, '?m=crops&l=crop_yield&i=56&c=233,100&panel=compare');
  const cmp = page.getByTestId('compare');
  await expect(cmp.locator('.chip')).toHaveCount(2);
  await expect(cmp.locator('table tbody tr')).toHaveCount(2);
  await expect(cmp).toContainText(/Latest common period: \d{4}/);
  await cmp.getByRole('radio', { name: /Index/ }).click();
  await expect(cmp).toContainText('= 100');
});

test('rankings list countries only, with eligibility notes', async ({ page }) => {
  await openApp(page, '?m=crops&l=crop_production&i=27&panel=rankings');
  const r = page.getByTestId('rankings');
  await expect(r.locator('tbody tr').first()).toContainText('1');
  await expect(r).not.toContainText('World');
  await expect(r).toContainText('Aggregates, composite areas');
  await r.getByRole('radio', { name: 'Growth' }).click();
  await expect(r).toContainText(/Average annual growth/);
});

test('advisers compute answers from the data', async ({ page }) => {
  const errors = trackErrors(page);
  await openApp(page, '?panel=advisers');
  await page.getByTestId('q-rice_where').click();
  await expect(page.locator('.answer').first()).toContainText(/India|China/);
  await expect(page.locator('.answer').first()).toContainText(/%/);
  await expect(page.getByTestId('legend')).toContainText('Rice');
  await page.getByTestId('q-pou_regions').click();
  await expect(page.locator('.answer').nth(1)).toContainText(/Africa/);
  expect(errors).toEqual([]);
});

test('a story walks through computed steps', async ({ page }) => {
  await openApp(page, '?panel=stories');
  await page.getByTestId('story-maize').click();
  const story = page.getByTestId('story-active');
  await expect(story.locator('.story-text')).toContainText(/1961.*\d/);
  await expect(page.getByTestId('turn')).toHaveText('1961');
  await story.getByRole('button', { name: 'Next' }).click();
  await expect(story.locator('.story-text')).toContainText(/times/);
  await expect(page).toHaveURL(/story=maize(%3A|:)1/);
});

test('language switch translates the interface', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Settings' }).click();
  await page.getByTestId('lang-fr').click();
  await page.keyboard.press('Escape');
  await expect(page.locator('.topbar')).toContainText('Classements');
  await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
  await expect(page.getByTestId('legend')).toContainText('Pas de données');
});

test('CSV export carries metadata, flags and attribution', async ({ page }) => {
  await openApp(page, '?m=crops&l=crop_production&i=15');
  await page.getByRole('button', { name: 'Share' }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-csv').click()]);
  const text = await (await download.createReadStream()).toArray().then((c) => Buffer.concat(c).toString('utf8'));
  expect(download.suggestedFilename()).toMatch(/\.csv$/);
  expect(text).toContain('# Indicator');
  expect(text).toContain('Licence: CC-BY-4.0');
  expect(text).toContain('area_code,m49,iso3,area');
  expect(text).toContain('not an official FAO product');
  expect(text).toMatch(/\n231,840,USA,United States of America,country,\d{4},\d+/);
});

test('map PNG export downloads an image', async ({ page }) => {
  await openApp(page);
  await page.getByRole('button', { name: 'Share' }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('export-png').click()]);
  expect(download.suggestedFilename()).toMatch(/agriworld-map-.*\.png$/);
});

test('Almanac documents the indicator, flags and methodology', async ({ page }) => {
  await openApp(page);
  await page.keyboard.press('?');
  const dlg = page.getByRole('dialog', { name: 'Almanac' });
  await expect(dlg).toContainText('QCL');
  await dlg.getByRole('button', { name: 'Observation flags' }).click();
  await expect(dlg).toContainText('Missing value; suppressed');
  await dlg.getByRole('button', { name: 'Methodology' }).click();
  await expect(dlg).toContainText('never replaced by zero');
});

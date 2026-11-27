// Captures documentation screenshots (run with SCREENSHOTS=1 npx playwright test --project=screenshots).
import { test } from '@playwright/test';
import { openApp } from './helpers';

const views: [string, string, string?][] = [
  ['01-landing', ''],
  ['02-country-profile', '?m=crops&l=crop_yield&i=56&a=100'],
  ['03-food-security', '?m=food_security&l=pou'],
  ['04-compare', '?m=crops&l=crop_yield&i=56&c=233,226,100,21&panel=compare'],
  ['05-rankings-change', '?m=land&l=forest_land&v=change&b=1990&panel=rankings'],
  ['06-story', '?story=coffee_cocoa:0'],
  ['07-french-dark', '?m=climate&l=afs_emissions&lang=fr', 'dark'],
  ['08-census', '?m=farm_structure&l=holdings_avg_area&a=68'],
];
for (const [name, q, scheme] of views) {
  test(name, async ({ page }) => {
    if (scheme === 'dark') await page.emulateMedia({ colorScheme: 'dark' });
    await openApp(page, q);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: `docs/screenshots/${name}.png` });
  });
}

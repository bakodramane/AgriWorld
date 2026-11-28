import { defineConfig, devices } from '@playwright/test';

const chromiumArgs = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'];

export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  expect: { timeout: 20_000 },
  fullyParallel: false,
  workers: process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: { baseURL: 'http://localhost:4173', trace: 'off', launchOptions: { args: chromiumArgs } },
  projects: [
    { name: 'desktop-chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, launchOptions: { args: chromiumArgs } }, testIgnore: /pages-base|screenshots|mobile/ },
    { name: 'mobile-chromium', use: { ...devices['Pixel 7'], launchOptions: { args: chromiumArgs } }, testMatch: /mobile\.spec/ },
    { name: 'pages-base', use: { ...devices['Desktop Chrome'], baseURL: 'http://localhost:4174', launchOptions: { args: chromiumArgs } }, testMatch: /pages-base\.spec/ },
    ...(process.env.E2E_FIREFOX ? [{ name: 'desktop-firefox', use: { ...devices['Desktop Firefox'] }, testMatch: /smoke\.spec/ }] : []),
    ...(process.env.SCREENSHOTS ? [{ name: 'screenshots', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1, launchOptions: { args: chromiumArgs } }, testMatch: /screenshots\.spec/ }] : []),
  ],
  webServer: [
    { command: 'npx vite build && npx vite preview --port 4173 --strictPort', port: 4173, reuseExistingServer: !process.env.CI, timeout: 180_000 },
    { command: 'AGRIWORLD_BASE=/AgriWorld/ npx vite build --outDir dist-pages && npx vite preview --outDir dist-pages --base /AgriWorld/ --port 4174 --strictPort', port: 4174, reuseExistingServer: !process.env.CI, timeout: 180_000 },
  ],
});

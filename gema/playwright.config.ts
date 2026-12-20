import { defineConfig, devices } from '@playwright/test';

/**
 * E2E di tiga perangkat (GDD Fase 0): Pixel 7, iPhone 14, dan desktop.
 * Semua memakai Chromium (WebKit tidak tersedia di lingkungan CI ini);
 * viewport, DPR, sentuh, dan user agent tetap meniru perangkat aslinya.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 120_000,
  expect: { timeout: 15_000 },
  fullyParallel: true,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? 'github' : 'list',
  use: {
    baseURL: 'http://localhost:4173',
    trace: 'off',
    screenshot: 'only-on-failure',
  },
  projects: [
    { name: 'pixel-7', use: { ...devices['Pixel 7'] } },
    { name: 'iphone-14', use: { ...devices['iPhone 14'], browserName: 'chromium' } },
    { name: 'desktop', use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 768 } } },
  ],
  webServer: {
    // Di CI build sudah dijalankan langkah sebelumnya; lokal build dulu supaya selalu terbaru.
    command: `${process.env.CI ? '' : 'npm run build && '}npx vite preview --port 4173 --strictPort`,
    url: 'http://localhost:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
});

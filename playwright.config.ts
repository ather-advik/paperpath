import { defineConfig, devices } from '@playwright/test'

const channel = process.env.PAPERPATH_BROWSER || undefined
const port = Number(process.env.PAPERPATH_TEST_PORT || 4173)
const baseURL = 'http://127.0.0.1:' + port

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  timeout: 90_000,
  expect: { timeout: 8_000 },
  fullyParallel: false,
  workers: 1,
  reporter: 'list',
  use: { baseURL, channel, actionTimeout: 10_000, launchOptions: { args: ['--disable-gpu'] }, trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'], channel } },
    { name: 'mobile', testMatch: '**/layout.spec.ts', use: { ...devices['Pixel 7'], channel } },
  ],
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port ' + port + ' --strictPort --bypass-lock',
    url: baseURL,
    reuseExistingServer: false,
    timeout: 30_000,
  },
})
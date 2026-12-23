import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4196'

export default defineConfig({
  testDir: '.',
  testMatch: '**/competition-diagnostics.benchmark.ts',
  outputDir: '../test-results-competition-diagnostics',
  workers: 1,
  reporter: 'list',
  use: { baseURL, channel: process.env.PAPERPATH_BROWSER, launchOptions: { args: ['--disable-gpu'] } },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4196 --strictPort --bypass-lock',
    url: baseURL,
    reuseExistingServer: false,
  },
})

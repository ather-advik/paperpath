import { defineConfig, devices } from '@playwright/test'
import { fileURLToPath } from 'node:url'

const port = Number(process.env.PAPERPATH_CHALLENGE_PORT || 4191)
const baseURL = 'http://127.0.0.1:' + port

export default defineConfig({
  testDir: '.',
  testMatch: '**/challenge.benchmark.ts',
  outputDir: '../test-results-challenge',
  workers: 1,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    channel: process.env.PAPERPATH_BROWSER || undefined,
    baseURL,
    trace: 'off', launchOptions: { args: ['--disable-gpu'] },
  },
  webServer: process.env.PAPERPATH_CHALLENGE_EXTERNAL_SERVER === '1' ? undefined : {
    command: 'npm run preview -- --host 127.0.0.1 --port ' + port + ' --strictPort --bypass-lock',
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    url: baseURL,
    reuseExistingServer: false,
    timeout: 30_000,
  },
})

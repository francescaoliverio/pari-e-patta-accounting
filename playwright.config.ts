import { defineConfig, devices } from '@playwright/test'

const url = 'http://localhost:4180'

/** The built app, with the security policy of the real site. Out of the CI: run it with `npm run test:browser`. */
export default defineConfig({
  testDir: 'tests/browser',
  outputDir: 'node_modules/.cache/playwright',
  forbidOnly: true,
  use: { baseURL: url, viewport: { width: 1440, height: 900 } },
  projects: [
    { name: 'light', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, colorScheme: 'light' } },
    { name: 'dark', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 }, colorScheme: 'dark' } },
  ],
  webServer: { command: 'npm run build && npm run preview -- --port 4180 --strictPort', url, reuseExistingServer: false },
})

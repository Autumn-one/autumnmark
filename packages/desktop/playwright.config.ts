import { defineConfig } from '@playwright/test'

// Keep this config at the package root, where Playwright is invoked and auto-loads it.
export default defineConfig({
  testDir: process.env.AUTUMNMARK_PRO === '1' ? './.pro/test/e2e' : './test/e2e',
  workers: 1,
  testMatch: '**/*.spec.ts',
  use: {
    headless: true,
    viewport: { width: 1280, height: 720 }
  },
  timeout: 30000
})

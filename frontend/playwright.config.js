import { defineConfig } from '@playwright/test'

// Own port, so tests never run against (or collide with) a dev server on 18003.
const PORT = 18013

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  timeout: 20_000,
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    browserName: 'chromium',
    // the card's entrance and idle float would otherwise move what we measure
    contextOptions: { reducedMotion: 'reduce' }
  },
  webServer: {
    command: `npx vite --host 127.0.0.1 --port ${PORT} --strictPort`,
    url: `http://127.0.0.1:${PORT}`,
    reuseExistingServer: false
  }
})

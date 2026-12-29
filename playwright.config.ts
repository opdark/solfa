import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: 'e2e', timeout: 90000, workers: 10, fullyParallel: true, reporter: 'list',
  use: { baseURL: 'http://localhost:5184' },
  webServer: { command: 'npx vite preview', url: 'http://localhost:5184', reuseExistingServer: false },
});

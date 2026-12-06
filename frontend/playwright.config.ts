import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: 'tests', timeout: 90_000, workers: 1, fullyParallel: false,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: 'http://127.0.0.1:5173',
    launchOptions: { executablePath: process.env.DDG_CHROME || undefined },
  },
  webServer: [
    {
      command: process.platform === 'win32'
        ? 'powershell -NoProfile -ExecutionPolicy Bypass -File ../scripts/ddg-local-backend.ps1'
        : 'cd ../backend && .venv/bin/python -m uvicorn ddg.main:development_app --factory --host 127.0.0.1 --port 8000 --no-access-log',
      url: 'http://127.0.0.1:8000/api/session', reuseExistingServer: false, timeout: 30_000,
    },
    {
      command: 'npm run dev', url: 'http://127.0.0.1:5173',
      env: { VITE_DDG_DEVELOPMENT: 'true' }, reuseExistingServer: false, timeout: 30_000,
    },
  ],
});

import { defineConfig, devices } from '@playwright/test';

const frontendPort = process.env.DDG_E2E_FRONTEND_PORT || '3000';
const backendPort = process.env.DDG_E2E_BACKEND_PORT || '8000';
const frontendUrl = 'http://localhost:' + frontendPort;
if (![frontendPort, backendPort].every(port => /^\d+$/.test(port) && +port > 0 && +port < 65536)) {
  throw new Error('Test ports must be numeric TCP ports.');
}

export default defineConfig({
  testDir: 'tests', timeout: 90_000, workers: 1, fullyParallel: false,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: frontendUrl,
    channel: process.platform === 'win32' && !process.env.DDG_CHROME ? 'chrome' : undefined,
    launchOptions: { executablePath: process.env.DDG_CHROME || undefined },
  },
  webServer: [
    {
      command: process.platform === 'win32'
        ? 'powershell -NoProfile -ExecutionPolicy Bypass -File ../scripts/ddg-local-backend.ps1 -Port ' + backendPort
        : 'cd ../backend && .venv/bin/python -m uvicorn ddg.main:development_app --factory --host 127.0.0.1 --no-access-log --port ' + backendPort,
      url: 'http://localhost:' + backendPort + '/api/session', reuseExistingServer: false, timeout: 90_000,
    },
    {
      command: 'npm start', url: frontendUrl,
      env: { BROWSER: 'none', HOST: 'localhost', PORT: frontendPort, DDG_E2E_BACKEND_PORT: backendPort, REACT_APP_DDG_DEVELOPMENT: 'true' }, reuseExistingServer: false, timeout: 180_000,
    },
  ],
});

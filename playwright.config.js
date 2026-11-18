const { defineConfig } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests/browser',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  use: {
    baseURL: process.env.E2E_BASE_URL || 'http://127.0.0.1:8001',
    browserName: 'chromium',
    channel: 'chrome',
    trace: 'retain-on-failure',
  },
  webServer: process.env.E2E_BASE_URL ? undefined : [
    {
      command: '.venv/bin/uvicorn app.model_stub:app --host 127.0.0.1 --port 8002 --no-access-log',
      url: 'http://127.0.0.1:8002/health',
      reuseExistingServer: !process.env.CI,
    },
    {
      command: '.venv/bin/python tests/fixtures/atlassian_server.py',
      url: 'http://127.0.0.1:8001/api/ready',
      reuseExistingServer: !process.env.CI,
      env: {
        PYTHONPATH: '.',
        APP_ENV: 'development',
        DEBUG: 'false',
        DATABASE_URL: process.env.DATABASE_URL || 'postgresql://rag_loaded:local_only_password@127.0.0.1:5432/rag_loaded',
        APP_DATABASE_URL: process.env.APP_DATABASE_URL || 'postgresql://rag_app:local_app_password@127.0.0.1:5432/rag_loaded',
        MODEL_API_URL: 'http://127.0.0.1:8002/v1/chat/completions',
        MODEL_API_KEY: 'local-stub-only',
        MODEL_NAME: 'local-stub',
      },
    },
  ],
});

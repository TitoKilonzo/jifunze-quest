import { defineConfig } from "@playwright/test";

// Set E2E_BASE_URL to run the tests against an already deployed site (for example staging).
// The deployed database must be freshly migrated and seeded (see docs/deployment/DEPLOYMENT.md).
const deployedUrl = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "e2e",
  expect: { timeout: 15_000 },
  use: { baseURL: deployedUrl ?? "http://localhost:5173", trace: "retain-on-failure" },
  ...(deployedUrl
    ? {}
    : {
        webServer: [
          {
            command: "npm run start --workspace=apps/api",
            url: "http://localhost:4000/api/v1/health",
            env: { PORT: "4000", WEB_ORIGIN: "http://localhost:5173" },
            reuseExistingServer: !process.env.CI,
          },
          {
            command: "npm run dev:e2e --workspace=apps/web",
            url: "http://localhost:5173",
            reuseExistingServer: !process.env.CI,
          },
        ],
      }),
});

import { defineConfig } from "@playwright/test";

// Set E2E_BASE_URL to run the tests against an already deployed site (for example staging).
// The deployed database must be freshly migrated and seeded (see docs/deployment/DEPLOYMENT.md).
const deployedUrl = process.env.E2E_BASE_URL;

export default defineConfig({
  testDir: "e2e",
  use: { baseURL: deployedUrl ?? "http://localhost:5173", trace: "retain-on-failure" },
  ...(deployedUrl
    ? {}
    : {
        webServer: [
          { command: "pnpm --filter @jq/api start", url: "http://localhost:4000/api/v1/health", reuseExistingServer: !process.env.CI },
          { command: "pnpm --filter @jq/web dev", url: "http://localhost:5173", reuseExistingServer: !process.env.CI },
        ],
      }),
});

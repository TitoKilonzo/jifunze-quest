import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  use: { baseURL: "http://localhost:5173", trace: "retain-on-failure" },
  webServer: [
    { command: "pnpm --filter @jq/api start", url: "http://localhost:4000/api/v1/health", reuseExistingServer: !process.env.CI },
    { command: "pnpm --filter @jq/web dev", url: "http://localhost:5173", reuseExistingServer: !process.env.CI },
  ],
});

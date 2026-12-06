import { defineConfig } from "vitest/config";
import { readFileSync, existsSync } from "node:fs";

const env: Record<string, string> = {};
const file = new URL("../../.env", import.meta.url);
if (existsSync(file)) {
  for (const line of readFileSync(file, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) env[m[1]!] = m[2]!.replace(/^"|"$/g, "");
  }
}

export default defineConfig({
  test: {
    // Real variables (CI) win over .env. Tests never call a real AI provider.
    env: {
      ...env,
      ...(process.env as Record<string, string>),
      NODE_ENV: "test",
      AI_ROUTE_TUTOR: "mock",
      AI_ROUTE_GENERATION: "mock",
      AI_TUTOR_ENABLED: "true",
    },
    fileParallelism: false,
    testTimeout: 20_000,
    exclude: env.DATABASE_URL || process.env.DATABASE_URL
      ? undefined
      : [
          "**/node_modules/**",
          "**/dist/**",
          "**/*.integration.test.ts",
          "**/journey.test.ts",
        ],
  },
});

import js from "@eslint/js";
import tseslint from "typescript-eslint";
import hooks from "eslint-plugin-react-hooks";

export default tseslint.config(
  { ignores: ["**/dist/**", "**/node_modules/**", "playwright-report/**", "test-results/**", ".sandbox/**"] },
  js.configs.recommended,
  ...tseslint.configs.recommended,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "@typescript-eslint/no-namespace": "off",
    },
  },
  { files: ["apps/web/**/*.tsx", "apps/web/**/*.ts"], plugins: { "react-hooks": hooks }, rules: hooks.configs.recommended.rules },
  // JQ-111: API code logs through infrastructure/logging/logger (redaction, request IDs), not console.
  { files: ["apps/api/src/**/*.ts"], rules: { "no-console": "error" } },
  // Node scripts (no TypeScript, no bundler).
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: {
      globals: { process: "readonly", console: "readonly", fetch: "readonly", URL: "readonly", Headers: "readonly", AbortSignal: "readonly", setTimeout: "readonly" },
    },
  },
  // The offline service worker runs in the browser worker scope.
  {
    files: ["apps/web/public/sw.js"],
    languageOptions: {
      globals: { self: "readonly", caches: "readonly", fetch: "readonly", URL: "readonly", Response: "readonly" },
    },
  },
  // Tests read loosely typed HTTP responses.
  { files: ["**/tests/**", "e2e/**"], rules: { "@typescript-eslint/no-explicit-any": "off" } },
);

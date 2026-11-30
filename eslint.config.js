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
  // Tests read loosely typed HTTP responses.
  { files: ["**/tests/**", "e2e/**"], rules: { "@typescript-eslint/no-explicit-any": "off" } },
);

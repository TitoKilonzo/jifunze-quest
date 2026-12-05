import { describe, expect, it } from "vitest";
import { assertDatabaseUrlForEnvironment } from "../src/infrastructure/database/database-config";

describe("production database configuration", () => {
  it("refuses to start without a database URL", () => {
    expect(() => assertDatabaseUrlForEnvironment("production", "")).toThrow(/DATABASE_URL/);
  });

  it("allows local test and development defaults", () => {
    expect(() => assertDatabaseUrlForEnvironment("development", "")).not.toThrow();
    expect(() => assertDatabaseUrlForEnvironment("test", "")).not.toThrow();
  });
});

import { describe, expect, it } from "vitest";
import { ensureTutorEnabled } from "../src/modules/ai/tutor-access";

describe("AI tutor feature flag", () => {
  it("blocks the tutor when disabled", () => {
    expect(() => ensureTutorEnabled(false)).toThrowError(
      expect.objectContaining({ status: 404, code: "FEATURE_DISABLED" }),
    );
  });

  it("allows the tutor when explicitly enabled", () => {
    expect(() => ensureTutorEnabled(true)).not.toThrow();
  });
});

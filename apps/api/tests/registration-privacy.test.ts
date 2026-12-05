import { describe, expect, it } from "vitest";

import { isDuplicateEmail } from "../src/modules/auth/auth.service";

describe("registration privacy", () => {
  it("recognizes only email uniqueness conflicts", () => {
    expect(isDuplicateEmail({ code: "P2002", meta: { target: ["email"] } })).toBe(true);
    expect(isDuplicateEmail({ code: "P2002", meta: { target: ["anotherField"] } })).toBe(false);
    expect(isDuplicateEmail({ code: "P2002", meta: { target: "users_email_key" } })).toBe(true);
    expect(isDuplicateEmail({ code: "P2002", meta: { target: ["anotherField"] } })).toBe(false);
    expect(isDuplicateEmail({ code: "OTHER", meta: { target: ["email"] } })).toBe(false);
  });
});

import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app";

describe("security response headers", () => {
  it("always sends a CSP that only allows same-origin framing", async () => {
    const response = await request(createApp()).get("/missing");

    const directives = response.headers["content-security-policy"]
      .split(";")
      .map((directive: string) => directive.trim());
    expect(directives).toContain("frame-ancestors 'self'");
  });
});

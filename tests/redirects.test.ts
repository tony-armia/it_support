import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { sanitizeNextPath } from "../src/lib/auth/redirects.ts";

describe("sanitizeNextPath", () => {
  it("allows safe relative internal paths", () => {
    assert.equal(sanitizeNextPath("/dashboard"), "/dashboard");
    assert.equal(sanitizeNextPath("/admin"), "/admin");
    assert.equal(sanitizeNextPath("/dashboard?status=open"), "/dashboard?status=open");
    assert.equal(sanitizeNextPath("/reset-password"), "/reset-password");
  });

  it("blocks open-redirect payloads", () => {
    assert.equal(sanitizeNextPath("https://evil.example"), "/dashboard");
    assert.equal(sanitizeNextPath("http://evil.example/admin"), "/dashboard");
    assert.equal(sanitizeNextPath("//evil.example"), "/dashboard");
    assert.equal(sanitizeNextPath("/\\evil.example"), "/dashboard");
    assert.equal(sanitizeNextPath("javascript:alert(1)"), "/dashboard");
    assert.equal(sanitizeNextPath(null), "/dashboard");
    assert.equal(sanitizeNextPath(""), "/dashboard");
  });
});

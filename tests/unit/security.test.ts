import { describe, expect, it } from "vitest";
import { sanitizeNextPath } from "@/lib/auth/redirects";
import { buildSafeErrorSummary } from "@/lib/logging/logger";
import { evaluateSameOriginRequest } from "@/lib/security/csrf";

describe("sanitizeNextPath", () => {
  it("allows safe relative internal paths", () => {
    expect(sanitizeNextPath("/dashboard")).toBe("/dashboard");
    expect(sanitizeNextPath("/admin")).toBe("/admin");
    expect(sanitizeNextPath("/dashboard?status=open")).toBe(
      "/dashboard?status=open"
    );
    expect(sanitizeNextPath("/reset-password")).toBe("/reset-password");
  });

  it("blocks open-redirect payloads", () => {
    expect(sanitizeNextPath("https://evil.example")).toBe("/dashboard");
    expect(sanitizeNextPath("http://evil.example/admin")).toBe("/dashboard");
    expect(sanitizeNextPath("//evil.example")).toBe("/dashboard");
    expect(sanitizeNextPath("/\\evil.example")).toBe("/dashboard");
    expect(sanitizeNextPath("javascript:alert(1)")).toBe("/dashboard");
    expect(sanitizeNextPath(null)).toBe("/dashboard");
    expect(sanitizeNextPath("")).toBe("/dashboard");
  });
});

describe("evaluateSameOriginRequest (CSRF)", () => {
  it("allows requests authenticated with Bearer tokens", () => {
    const req = new Request("http://localhost:3010/api/tickets", {
      method: "POST",
      headers: {
        Authorization: "Bearer header.payload.signature",
        Origin: "https://evil.example",
      },
    });
    expect(evaluateSameOriginRequest(req)).toEqual({ allowed: true });
  });

  it("allows same-origin cookie-mode mutations", () => {
    const req = new Request("http://localhost:3010/api/tickets", {
      method: "POST",
      headers: {
        host: "localhost:3010",
        origin: "http://localhost:3010",
        "sec-fetch-site": "same-origin",
      },
    });
    expect(evaluateSameOriginRequest(req)).toEqual({ allowed: true });
  });

  it("blocks cross-site Origin header", () => {
    const req = new Request("http://localhost:3010/api/tickets", {
      method: "POST",
      headers: {
        host: "localhost:3010",
        origin: "https://attacker.example",
      },
    });
    expect(evaluateSameOriginRequest(req).allowed).toBe(false);
  });

  it("blocks Sec-Fetch-Site: cross-site", () => {
    const req = new Request("http://localhost:3010/api/tickets", {
      method: "DELETE",
      headers: {
        "sec-fetch-site": "cross-site",
      },
    });
    expect(evaluateSameOriginRequest(req).allowed).toBe(false);
  });

  it("blocks cookie-mode mutations missing both Origin and Sec-Fetch-Site", () => {
    const req = new Request("http://localhost:3010/api/tickets", {
      method: "PATCH",
    });
    expect(evaluateSameOriginRequest(req).allowed).toBe(false);
  });
});

describe("buildSafeErrorSummary", () => {
  it("redacts JWTs, Bearer tokens, API keys, and passwords from log output", () => {
    const summary = buildSafeErrorSummary(
      "auth.test",
      new Error(
        "Failed with Bearer abc.def.ghi and eyJhbGciOi.eyJzdWIiOi.sig123 password=MySecret123 apikey=sb_secret_xyz123"
      )
    );

    expect(summary.scope).toBe("auth.test");
    expect(summary.message).not.toContain("abc.def.ghi");
    expect(summary.message).not.toContain("eyJhbGciOi");
    expect(summary.message).not.toContain("MySecret123");
    expect(summary.message).not.toContain("sb_secret_xyz123");
    expect(summary.message).toContain("[REDACTED]");
  });

  it("truncates overly long messages safely", () => {
    const summary = buildSafeErrorSummary("db", new Error("x".repeat(500)));
    expect(summary.message.length).toBeLessThanOrEqual(303);
  });
});

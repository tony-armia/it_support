import { ApiError } from "@/lib/api/errors";

function normalizeOrigin(rawUrl: string): string | null {
  try {
    return new URL(rawUrl).origin.toLowerCase();
  } catch {
    return null;
  }
}

function getRequestExpectedOrigin(request: Request): string | null {
  const forwardedHost = request.headers.get("x-forwarded-host");
  const host = (forwardedHost ?? request.headers.get("host"))?.split(",")[0]?.trim();
  const forwardedProto = request.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();

  if (host) {
    let proto = forwardedProto;
    if (!proto) {
      try {
        proto = new URL(request.url).protocol.replace(":", "");
      } catch {
        proto = "http";
      }
    }
    return normalizeOrigin(`${proto}://${host}`);
  }

  return normalizeOrigin(request.url);
}

export interface CsrfCheckResult {
  allowed: boolean;
  reason?: string;
}

/**
 * Pure CSRF check for state-changing HTTP methods (POST, PATCH, PUT, DELETE).
 * - Requests authenticating via explicit Authorization: Bearer <token> are not
 *   vulnerable to cookie CSRF and are allowed.
 * - Cookie-authenticated browser requests must come from the same origin.
 */
export function evaluateSameOriginRequest(
  request: Request,
  configuredSiteUrl?: string
): CsrfCheckResult {
  const authHeader = request.headers.get("authorization");
  if (authHeader && /^Bearer\s+\S+/i.test(authHeader)) {
    return { allowed: true };
  }

  const secFetchSite = request.headers.get("sec-fetch-site");
  if (secFetchSite === "cross-site") {
    return {
      allowed: false,
      reason: "Cross-site mutation requests are blocked.",
    };
  }

  const originHeader = request.headers.get("origin");
  if (originHeader) {
    const requestOrigin = normalizeOrigin(originHeader);
    if (!requestOrigin) {
      return {
        allowed: false,
        reason: "Malformed Origin header.",
      };
    }

    const expectedOrigin = getRequestExpectedOrigin(request);
    const allowedOrigins = new Set<string>();
    if (expectedOrigin) allowedOrigins.add(expectedOrigin);

    if (configuredSiteUrl) {
      const configuredOrigin = normalizeOrigin(configuredSiteUrl);
      if (configuredOrigin) allowedOrigins.add(configuredOrigin);
    }

    if (!allowedOrigins.has(requestOrigin)) {
      return {
        allowed: false,
        reason: "Request Origin does not match application origin.",
      };
    }

    return { allowed: true };
  }

  if (secFetchSite === "same-origin") {
    return { allowed: true };
  }

  return {
    allowed: false,
    reason: "Missing Origin header on cookie-authenticated mutation request.",
  };
}

export function verifySameOrigin(request: Request): void {
  const result = evaluateSameOriginRequest(
    request,
    process.env.NEXT_PUBLIC_SITE_URL
  );
  if (!result.allowed) {
    throw new ApiError(
      403,
      "CSRF_FORBIDDEN",
      result.reason ?? "Cross-site request blocked."
    );
  }
}

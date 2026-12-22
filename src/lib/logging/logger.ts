const REDACT_PATTERNS = [
  /bearer\s+[a-z0-9\-._~+/]+=*/gi,
  /eyJ[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+/g, // JWT
  /sb_(?:secret|publishable)_[a-zA-Z0-9_-]+/gi,
  /(password|secret|token|authorization|cookie|apikey|api_key)\s*[:=]\s*[^\s,;]+/gi,
];

function sanitizeString(value: string): string {
  let sanitized = value;
  for (const pattern of REDACT_PATTERNS) {
    sanitized = sanitized.replace(pattern, "[REDACTED]");
  }
  return sanitized.length > 300 ? `${sanitized.slice(0, 300)}...` : sanitized;
}

export interface SafeErrorSummary {
  scope: string;
  name?: string;
  code?: string;
  message: string;
}

/**
 * Formats errors for server logs while stripping JWTs, Bearer tokens, API keys,
 * cookies, passwords, and other sensitive fragments.
 */
export function buildSafeErrorSummary(
  scope: string,
  error: unknown
): SafeErrorSummary {
  if (error instanceof Error) {
    const code =
      "code" in error && typeof (error as { code?: unknown }).code === "string"
        ? (error as { code: string }).code
        : undefined;
    return {
      scope,
      name: error.name,
      ...(code ? { code } : {}),
      message: sanitizeString(error.message),
    };
  }

  if (typeof error === "object" && error !== null) {
    const code =
      "code" in error && typeof (error as { code?: unknown }).code === "string"
        ? (error as { code: string }).code
        : undefined;
    const rawMessage =
      "message" in error &&
      typeof (error as { message?: unknown }).message === "string"
        ? (error as { message: string }).message
        : "Unexpected non-Error failure";

    return {
      scope,
      ...(code ? { code } : {}),
      message: sanitizeString(rawMessage),
    };
  }

  return {
    scope,
    message: sanitizeString(String(error)),
  };
}

export function logServerError(scope: string, error: unknown): void {
  console.error(`[${scope}]`, buildSafeErrorSummary(scope, error));
}

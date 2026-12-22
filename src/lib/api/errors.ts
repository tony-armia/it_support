import { NextResponse } from "next/server";

export type FieldErrors = Record<string, string>;

export const PRIVATE_NO_STORE_HEADERS: Record<string, string> = {
  "Cache-Control": "no-store, private",
  Vary: "Cookie, Authorization",
};

export function jsonPrivate<T>(data: T, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: PRIVATE_NO_STORE_HEADERS,
  });
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: FieldErrors;

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors?: FieldErrors
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

export function jsonError(
  status: number,
  code: string,
  message: string,
  fieldErrors?: FieldErrors
) {
  return NextResponse.json(
    {
      error: {
        code,
        message,
        ...(fieldErrors && Object.keys(fieldErrors).length > 0
          ? { fieldErrors }
          : {}),
      },
    },
    {
      status,
      headers: PRIVATE_NO_STORE_HEADERS,
    }
  );
}

export async function parseJsonBody(request: Request): Promise<unknown> {
  let rawText = "";
  try {
    rawText = await request.text();
  } catch {
    throw new ApiError(400, "INVALID_JSON", "Could not read request body.");
  }

  if (!rawText.trim()) {
    throw new ApiError(400, "INVALID_JSON", "Request body cannot be empty.");
  }

  try {
    return JSON.parse(rawText) as unknown;
  } catch {
    throw new ApiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }
}

function isNextControlFlowError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "digest" in error &&
    typeof (error as { digest?: unknown }).digest === "string" &&
    (error as { digest: string }).digest.startsWith("NEXT_")
  );
}

export function handleApiError(error: unknown) {
  if (isNextControlFlowError(error)) {
    throw error;
  }

  if (error instanceof ApiError) {
    return jsonError(error.status, error.code, error.message, error.fieldErrors);
  }

  // Never log tokens, passwords, cookies, or full request payloads.
  console.error(
    "[API Error]",
    error instanceof Error ? { name: error.name, message: error.message } : "Unknown error"
  );
  return jsonError(
    500,
    "INTERNAL_SERVER_ERROR",
    "An unexpected server error occurred."
  );
}

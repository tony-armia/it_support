import type { SupabaseClient, User } from "@supabase/supabase-js";
import { connection } from "next/server";
import { ApiError } from "@/lib/api/errors";
import { isAdminRole } from "@/lib/auth/permissions";
import { logServerError } from "@/lib/logging/logger";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { UserProfile, UserRole } from "@/types/auth";

export interface AuthenticatedContext {
  supabase: SupabaseClient;
  user: User;
  profile: UserProfile;
}

export interface ServerPageSession {
  user: User;
  profile: UserProfile | null;
}

interface ProfileRow {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
}

function extractBearerToken(request: Request): string | undefined {
  const header = request.headers.get("authorization");
  if (!header) {
    return undefined;
  }

  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match || !match[1].trim()) {
    throw new ApiError(
      401,
      "UNAUTHORIZED",
      "Invalid Authorization header format. Expected: Bearer <token>."
    );
  }

  return match[1].trim();
}

function mapProfileRow(row: ProfileRow): UserProfile {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
  };
}

/**
 * Verifies the authenticated user on the server for every protected API request.
 * Never trusts client-supplied user IDs, roles, or session claims alone.
 */
export async function requireAuthenticatedUser(
  request: Request
): Promise<AuthenticatedContext> {
  const bearerToken = extractBearerToken(request);
  const supabase = await createSupabaseServerClient(bearerToken);

  const {
    data: { user },
    error: authError,
  } = bearerToken
    ? await supabase.auth.getUser(bearerToken)
    : await supabase.auth.getUser();

  if (authError || !user) {
    throw new ApiError(
      401,
      "UNAUTHORIZED",
      "Authentication required. Please sign in and try again."
    );
  }

  const { data: profileRow, error: profileError } = await supabase
    .from("profiles")
    .select("id, full_name, email, role")
    .eq("id", user.id)
    .maybeSingle<ProfileRow>();

  if (profileError) {
    logServerError("Auth Profile Lookup", profileError);
    throw new ApiError(
      500,
      "PROFILE_LOOKUP_FAILED",
      "Failed to load authenticated user profile."
    );
  }

  if (!profileRow) {
    throw new ApiError(
      403,
      "PROFILE_MISSING",
      "No application profile exists for this authenticated user."
    );
  }

  return { supabase, user, profile: mapProfileRow(profileRow) };
}

export function requireAdmin(context: AuthenticatedContext): void {
  if (!isAdminRole(context.profile.role)) {
    throw new ApiError(403, "FORBIDDEN", "Administrator access required.");
  }
}

/**
 * Reads and verifies the current session inside protected Server Component pages.
 * Returns null if the user is unauthenticated or env vars are not configured.
 */
export async function getServerPageSession(): Promise<ServerPageSession | null> {
  // Wait for an incoming request before reading cookies or calling Supabase
  // (which internally uses Date.now() to check token expiry).
  await connection();

  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    (!process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY &&
      !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY)
  ) {
    return null;
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    return null;
  }

  const { data: profileRow } = await supabase
    .from("profiles")
    .select("id, full_name, email, role")
    .eq("id", user.id)
    .maybeSingle<ProfileRow>();

  return {
    user,
    profile: profileRow ? mapProfileRow(profileRow) : null,
  };
}

import type { SupabaseClient, User } from "@supabase/supabase-js";
import { ApiError } from "@/lib/api/errors";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { UserProfile, UserRole } from "@/types/auth";

export interface AuthenticatedContext {
  supabase: SupabaseClient;
  user: User;
  profile: UserProfile;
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

/**
 * Verifies the authenticated user on the server for every protected API request.
 * Never trusts client-supplied user IDs or roles.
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
    console.error("[Auth Profile Lookup Error]", profileError);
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

  const profile: UserProfile = {
    id: profileRow.id,
    fullName: profileRow.full_name,
    email: profileRow.email,
    role: profileRow.role,
  };

  return { supabase, user, profile };
}

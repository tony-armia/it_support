import { createServerClient } from "@supabase/ssr";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { getSupabasePublicEnv } from "./env";

/**
 * Creates a request-scoped Supabase client using ONLY the public anon key.
 * - If a Bearer token is supplied (e.g., Postman testing), queries run with
 *   that user's JWT in the Authorization header.
 * - Otherwise, session cookies are read/written via Next.js cookies().
 * Never uses the privileged service_role key.
 */
export async function createSupabaseServerClient(
  bearerToken?: string
): Promise<SupabaseClient> {
  const { url, anonKey } = getSupabasePublicEnv();

  if (bearerToken) {
    return createClient(url, anonKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
      global: {
        headers: {
          Authorization: `Bearer ${bearerToken}`,
        },
      },
    });
  }

  const cookieStore = await cookies();

  return createServerClient(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Setting cookies is ignored in read-only Server Component contexts.
        }
      },
    },
  });
}

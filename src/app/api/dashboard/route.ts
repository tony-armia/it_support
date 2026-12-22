import type { NextRequest } from "next/server";
import { getDashboardStats } from "@/features/tickets/services/ticketService";
import { handleApiError, jsonPrivate } from "@/lib/api/errors";
import { requireAuthenticatedUser } from "@/lib/auth/session";

export async function GET(request: NextRequest) {
  try {
    const { supabase, profile } = await requireAuthenticatedUser(request);
    const stats = await getDashboardStats(supabase);

    return jsonPrivate({ stats, user: profile }, 200);
  } catch (error) {
    return handleApiError(error);
  }
}

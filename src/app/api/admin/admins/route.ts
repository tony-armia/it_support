import type { NextRequest } from "next/server";
import { listAssignableAdmins } from "@/features/tickets/services/ticketService";
import { handleApiError, jsonPrivate } from "@/lib/api/errors";
import { requireAdmin, requireAuthenticatedUser } from "@/lib/auth/session";

export async function GET(request: NextRequest) {
  try {
    const context = await requireAuthenticatedUser(request);
    requireAdmin(context);

    const admins = await listAssignableAdmins(context.supabase);
    return jsonPrivate({ admins }, 200);
  } catch (error) {
    return handleApiError(error);
  }
}

import type { NextRequest } from "next/server";
import {
  createTicket,
  listTickets,
} from "@/features/tickets/services/ticketService";
import {
  ApiError,
  handleApiError,
  jsonPrivate,
  parseJsonBody,
} from "@/lib/api/errors";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { verifySameOrigin } from "@/lib/security/csrf";
import {
  validateCreateTicketPayload,
  validateStatusFilter,
} from "@/lib/validation/tickets";

export async function GET(request: NextRequest) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);

    const statusParam = request.nextUrl.searchParams.get("status");
    const statusResult = validateStatusFilter(statusParam);
    if (!statusResult.ok) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        statusResult.message,
        statusResult.fieldErrors
      );
    }

    const tickets = await listTickets(supabase, statusResult.value);
    return jsonPrivate({ tickets }, 200);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    verifySameOrigin(request);
    const { supabase, user } = await requireAuthenticatedUser(request);

    const body = await parseJsonBody(request);
    const validation = validateCreateTicketPayload(body);
    if (!validation.ok) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        validation.message,
        validation.fieldErrors
      );
    }

    // Ownership (created_by) comes strictly from verified authentication.
    const ticket = await createTicket(supabase, user.id, validation.value);
    return jsonPrivate({ ticket }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

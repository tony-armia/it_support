import type { NextRequest } from "next/server";
import {
  deleteTicket,
  getTicketById,
  updateTicket,
} from "@/features/tickets/services/ticketService";
import {
  ApiError,
  handleApiError,
  jsonPrivate,
  parseJsonBody,
} from "@/lib/api/errors";
import { requireAdmin, requireAuthenticatedUser } from "@/lib/auth/session";
import { verifySameOrigin } from "@/lib/security/csrf";
import {
  isValidUuid,
  validateUpdateTicketPayload,
} from "@/lib/validation/tickets";

interface TicketRouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(request: NextRequest, { params }: TicketRouteParams) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);
    const { id } = await params;

    if (!isValidUuid(id)) {
      throw new ApiError(400, "INVALID_ID", "Ticket ID must be a valid UUID.");
    }

    const ticket = await getTicketById(supabase, id);
    if (!ticket) {
      // Returns 404 both when missing and when RLS hides another user's ticket.
      throw new ApiError(404, "NOT_FOUND", "Ticket not found.");
    }

    return jsonPrivate({ ticket }, 200);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: TicketRouteParams
) {
  try {
    verifySameOrigin(request);
    const context = await requireAuthenticatedUser(request);
    requireAdmin(context);

    const { id } = await params;
    if (!isValidUuid(id)) {
      throw new ApiError(400, "INVALID_ID", "Ticket ID must be a valid UUID.");
    }

    const body = await parseJsonBody(request);
    const validation = validateUpdateTicketPayload(body);
    if (!validation.ok) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        validation.message,
        validation.fieldErrors
      );
    }

    const ticket = await updateTicket(context.supabase, id, validation.value);
    if (!ticket) {
      throw new ApiError(404, "NOT_FOUND", "Ticket not found.");
    }

    return jsonPrivate({ ticket }, 200);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: NextRequest,
  { params }: TicketRouteParams
) {
  try {
    verifySameOrigin(request);
    const context = await requireAuthenticatedUser(request);
    requireAdmin(context);

    const { id } = await params;
    if (!isValidUuid(id)) {
      throw new ApiError(400, "INVALID_ID", "Ticket ID must be a valid UUID.");
    }

    const deleted = await deleteTicket(context.supabase, id);
    if (!deleted) {
      throw new ApiError(404, "NOT_FOUND", "Ticket not found.");
    }

    return jsonPrivate({ deleted: true, id }, 200);
  } catch (error) {
    return handleApiError(error);
  }
}

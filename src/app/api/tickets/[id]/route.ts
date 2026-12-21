import { NextResponse, type NextRequest } from "next/server";
import {
  getTicketById,
  updateTicketStatus,
} from "@/features/tickets/services/ticketService";
import {
  ApiError,
  handleApiError,
  parseJsonBody,
} from "@/lib/api/errors";
import { requireAuthenticatedUser } from "@/lib/auth/session";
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
      // Returns 404 both when the ticket does not exist and when RLS blocks
      // cross-user access, avoiding leaking whether another user's ticket exists.
      throw new ApiError(404, "NOT_FOUND", "Ticket not found.");
    }

    return NextResponse.json({ ticket }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

export async function PATCH(
  request: NextRequest,
  { params }: TicketRouteParams
) {
  try {
    const { supabase, profile } = await requireAuthenticatedUser(request);
    const { id } = await params;

    if (!isValidUuid(id)) {
      throw new ApiError(400, "INVALID_ID", "Ticket ID must be a valid UUID.");
    }

    // Only administrators may update ticket status (enforced here AND in RLS).
    if (profile.role !== "admin") {
      throw new ApiError(
        403,
        "FORBIDDEN",
        "Only administrators can update ticket status."
      );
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

    const ticket = await updateTicketStatus(
      supabase,
      id,
      validation.value.status
    );
    if (!ticket) {
      throw new ApiError(404, "NOT_FOUND", "Ticket not found.");
    }

    return NextResponse.json({ ticket }, { status: 200 });
  } catch (error) {
    return handleApiError(error);
  }
}

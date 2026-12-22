import type { NextRequest } from "next/server";
import {
  createTicketComment,
  listTicketComments,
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
  isValidUuid,
  validateCreateCommentPayload,
} from "@/lib/validation/tickets";

interface CommentsRouteParams {
  params: Promise<{ id: string }>;
}

export async function GET(
  request: NextRequest,
  { params }: CommentsRouteParams
) {
  try {
    const { supabase } = await requireAuthenticatedUser(request);
    const { id } = await params;

    if (!isValidUuid(id)) {
      throw new ApiError(400, "INVALID_ID", "Ticket ID must be a valid UUID.");
    }

    const comments = await listTicketComments(supabase, id);
    if (!comments) {
      throw new ApiError(404, "NOT_FOUND", "Ticket not found.");
    }

    return jsonPrivate({ comments }, 200);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  { params }: CommentsRouteParams
) {
  try {
    verifySameOrigin(request);
    const { supabase, user } = await requireAuthenticatedUser(request);
    const { id } = await params;

    if (!isValidUuid(id)) {
      throw new ApiError(400, "INVALID_ID", "Ticket ID must be a valid UUID.");
    }

    const body = await parseJsonBody(request);
    const validation = validateCreateCommentPayload(body);
    if (!validation.ok) {
      throw new ApiError(
        400,
        "VALIDATION_ERROR",
        validation.message,
        validation.fieldErrors
      );
    }

    // author_id comes strictly from verified authentication.
    const comment = await createTicketComment(
      supabase,
      id,
      user.id,
      validation.value
    );
    if (!comment) {
      throw new ApiError(404, "NOT_FOUND", "Ticket not found.");
    }

    return jsonPrivate({ comment }, 201);
  } catch (error) {
    return handleApiError(error);
  }
}

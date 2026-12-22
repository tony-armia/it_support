import type { UserProfile } from "@/types/auth";
import type {
  CreateCommentInput,
  CreateTicketInput,
  DashboardStats,
  Ticket,
  TicketComment,
  TicketStatusFilter,
  UpdateTicketInput,
} from "@/types/ticket";

interface ApiErrorPayload {
  error?: {
    code?: string;
    message?: string;
    fieldErrors?: Record<string, string>;
  };
}

export class ClientApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: Record<string, string>;

  constructor(
    status: number,
    code: string,
    message: string,
    fieldErrors?: Record<string, string>
  ) {
    super(message);
    this.name = "ClientApiError";
    this.status = status;
    this.code = code;
    this.fieldErrors = fieldErrors;
  }
}

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    cache: "no-store",
    headers: {
      ...(init?.body ? { "Content-Type": "application/json" } : {}),
      ...init?.headers,
    },
  });

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errorPayload = payload as ApiErrorPayload | null;
    throw new ClientApiError(
      response.status,
      errorPayload?.error?.code ?? "REQUEST_FAILED",
      errorPayload?.error?.message ?? `Request failed (${response.status}).`,
      errorPayload?.error?.fieldErrors
    );
  }

  return payload as T;
}

export async function fetchDashboard(): Promise<{
  stats: DashboardStats;
  user: UserProfile;
}> {
  return requestJson("/api/dashboard");
}

export async function fetchTickets(
  statusFilter: TicketStatusFilter
): Promise<{ tickets: Ticket[] }> {
  const query =
    statusFilter === "all" ? "" : `?status=${encodeURIComponent(statusFilter)}`;
  return requestJson(`/api/tickets${query}`);
}

export async function createTicketRequest(
  input: CreateTicketInput
): Promise<{ ticket: Ticket }> {
  return requestJson("/api/tickets", {
    method: "POST",
    body: JSON.stringify(input),
  });
}

export async function updateTicketRequest(
  ticketId: string,
  input: UpdateTicketInput
): Promise<{ ticket: Ticket }> {
  return requestJson(`/api/tickets/${encodeURIComponent(ticketId)}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
}

export async function deleteTicketRequest(
  ticketId: string
): Promise<{ deleted: boolean; id: string }> {
  return requestJson(`/api/tickets/${encodeURIComponent(ticketId)}`, {
    method: "DELETE",
  });
}

export async function fetchAssignableAdmins(): Promise<{
  admins: UserProfile[];
}> {
  return requestJson("/api/admin/admins");
}

export async function fetchTicketComments(
  ticketId: string
): Promise<{ comments: TicketComment[] }> {
  return requestJson(`/api/tickets/${encodeURIComponent(ticketId)}/comments`);
}

export async function createTicketCommentRequest(
  ticketId: string,
  input: CreateCommentInput
): Promise<{ comment: TicketComment }> {
  return requestJson(`/api/tickets/${encodeURIComponent(ticketId)}/comments`, {
    method: "POST",
    body: JSON.stringify(input),
  });
}

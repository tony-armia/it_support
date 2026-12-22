import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { GET as getAdmins } from "@/app/api/admin/admins/route";
import { GET as getDashboard } from "@/app/api/dashboard/route";
import {
  DELETE as deleteTicketRoute,
  GET as getTicketRoute,
  PATCH as patchTicketRoute,
} from "@/app/api/tickets/[id]/route";
import {
  GET as getCommentsRoute,
  POST as postCommentRoute,
} from "@/app/api/tickets/[id]/comments/route";
import { GET as getTickets, POST as postTicket } from "@/app/api/tickets/route";
import { ApiError } from "@/lib/api/errors";
import {
  ADMIN_PROFILE,
  EMPLOYEE_PROFILE,
  SAMPLE_COMMENT,
  SAMPLE_STATS,
  SAMPLE_TICKET,
  SAMPLE_TICKET_ID,
} from "../fixtures/tickets";

const mockRequireAuthenticatedUser = vi.fn();
const mockTicketService = {
  listTickets: vi.fn(),
  createTicket: vi.fn(),
  getTicketById: vi.fn(),
  updateTicket: vi.fn(),
  deleteTicket: vi.fn(),
  listTicketComments: vi.fn(),
  createTicketComment: vi.fn(),
  getDashboardStats: vi.fn(),
  listAssignableAdmins: vi.fn(),
};

vi.mock("@/lib/auth/session", async () => {
  const actual = await vi.importActual<typeof import("@/lib/auth/session")>(
    "@/lib/auth/session"
  );
  return {
    ...actual,
    requireAuthenticatedUser: (...args: unknown[]) =>
      mockRequireAuthenticatedUser(...args),
  };
});

vi.mock("@/features/tickets/services/ticketService", () => ({
  listTickets: (...args: unknown[]) => mockTicketService.listTickets(...args),
  createTicket: (...args: unknown[]) => mockTicketService.createTicket(...args),
  getTicketById: (...args: unknown[]) => mockTicketService.getTicketById(...args),
  updateTicket: (...args: unknown[]) => mockTicketService.updateTicket(...args),
  deleteTicket: (...args: unknown[]) => mockTicketService.deleteTicket(...args),
  listTicketComments: (...args: unknown[]) =>
    mockTicketService.listTicketComments(...args),
  createTicketComment: (...args: unknown[]) =>
    mockTicketService.createTicketComment(...args),
  getDashboardStats: (...args: unknown[]) =>
    mockTicketService.getDashboardStats(...args),
  listAssignableAdmins: (...args: unknown[]) =>
    mockTicketService.listAssignableAdmins(...args),
}));

function makeRequest(
  path: string,
  options: {
    method?: string;
    body?: unknown;
    headers?: Record<string, string>;
  } = {}
) {
  return new NextRequest(`http://localhost:3010${path}`, {
    method: options.method ?? "GET",
    headers: {
      origin: "http://localhost:3010",
      ...(options.body !== undefined
        ? { "content-type": "application/json" }
        : {}),
      ...options.headers,
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
}

describe("API Route Handlers integration (mocked Supabase boundary)", () => {
  beforeEach(() => {
    mockRequireAuthenticatedUser.mockReset();
    for (const fn of Object.values(mockTicketService)) {
      fn.mockReset();
    }
  });

  it("returns 401 with no-store header when unauthenticated", async () => {
    mockRequireAuthenticatedUser.mockRejectedValue(
      new ApiError(401, "UNAUTHORIZED", "Authentication required.")
    );

    const res = await getTickets(makeRequest("/api/tickets"));
    const body = await res.json();

    expect(res.status).toBe(401);
    expect(res.headers.get("cache-control")).toMatch(/no-store/i);
    expect(body.error.code).toBe("UNAUTHORIZED");
  });

  it("blocks cross-site cookie mutations with 403 CSRF_FORBIDDEN", async () => {
    const res = await postTicket(
      makeRequest("/api/tickets", {
        method: "POST",
        headers: { origin: "https://evil.example" },
        body: { title: "CSRF", description: "bad", priority: "low" },
      })
    );
    expect(res.status).toBe(403);
    expect((await res.json()).error.code).toBe("CSRF_FORBIDDEN");
    expect(mockRequireAuthenticatedUser).not.toHaveBeenCalled();
  });

  it("rejects privilege-escalation / spoofed fields on POST /api/tickets", async () => {
    mockRequireAuthenticatedUser.mockResolvedValue({
      supabase: {},
      user: { id: EMPLOYEE_PROFILE.id },
      profile: EMPLOYEE_PROFILE,
    });

    const res = await postTicket(
      makeRequest("/api/tickets", {
        method: "POST",
        body: {
          title: "Spoof",
          description: "Attempt",
          priority: "high",
          created_by: ADMIN_PROFILE.id,
          role: "admin",
        },
      })
    );
    expect(res.status).toBe(400);
    expect(mockTicketService.createTicket).not.toHaveBeenCalled();
  });

  it("creates ticket using verified server user.id on POST /api/tickets", async () => {
    mockRequireAuthenticatedUser.mockResolvedValue({
      supabase: {},
      user: { id: EMPLOYEE_PROFILE.id },
      profile: EMPLOYEE_PROFILE,
    });
    mockTicketService.createTicket.mockResolvedValue(SAMPLE_TICKET);

    const res = await postTicket(
      makeRequest("/api/tickets", {
        method: "POST",
        body: {
          title: SAMPLE_TICKET.title,
          description: SAMPLE_TICKET.description,
          priority: "high",
        },
      })
    );
    expect(res.status).toBe(201);
    expect(mockTicketService.createTicket).toHaveBeenCalledWith(
      {},
      EMPLOYEE_PROFILE.id,
      {
        title: SAMPLE_TICKET.title,
        description: SAMPLE_TICKET.description,
        priority: "high",
      }
    );
  });

  it("returns 404 when RLS hides another user's ticket on GET /api/tickets/:id", async () => {
    mockRequireAuthenticatedUser.mockResolvedValue({
      supabase: {},
      user: { id: EMPLOYEE_PROFILE.id },
      profile: EMPLOYEE_PROFILE,
    });
    mockTicketService.getTicketById.mockResolvedValue(null);

    const res = await getTicketRoute(
      makeRequest(`/api/tickets/${SAMPLE_TICKET_ID}`),
      { params: Promise.resolve({ id: SAMPLE_TICKET_ID }) }
    );
    expect(res.status).toBe(404);
  });

  it("returns 400 for invalid UUID on GET /api/tickets/:id", async () => {
    mockRequireAuthenticatedUser.mockResolvedValue({
      supabase: {},
      user: { id: EMPLOYEE_PROFILE.id },
      profile: EMPLOYEE_PROFILE,
    });

    const res = await getTicketRoute(makeRequest("/api/tickets/not-a-uuid"), {
      params: Promise.resolve({ id: "not-a-uuid" }),
    });
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe("INVALID_ID");
  });

  it("forbids employees from PATCH, DELETE, and GET /api/admin/admins", async () => {
    mockRequireAuthenticatedUser.mockResolvedValue({
      supabase: {},
      user: { id: EMPLOYEE_PROFILE.id },
      profile: EMPLOYEE_PROFILE,
    });

    const patchRes = await patchTicketRoute(
      makeRequest(`/api/tickets/${SAMPLE_TICKET_ID}`, {
        method: "PATCH",
        body: { status: "resolved" },
      }),
      { params: Promise.resolve({ id: SAMPLE_TICKET_ID }) }
    );
    expect(patchRes.status).toBe(403);

    const deleteRes = await deleteTicketRoute(
      makeRequest(`/api/tickets/${SAMPLE_TICKET_ID}`, { method: "DELETE" }),
      { params: Promise.resolve({ id: SAMPLE_TICKET_ID }) }
    );
    expect(deleteRes.status).toBe(403);

    const adminsRes = await getAdmins(makeRequest("/api/admin/admins"));
    expect(adminsRes.status).toBe(403);
  });

  it("allows admins to PATCH, DELETE, and list assignable admins", async () => {
    mockRequireAuthenticatedUser.mockResolvedValue({
      supabase: {},
      user: { id: ADMIN_PROFILE.id },
      profile: ADMIN_PROFILE,
    });
    mockTicketService.updateTicket.mockResolvedValue({
      ...SAMPLE_TICKET,
      status: "in_progress",
      assignedTo: ADMIN_PROFILE.id,
    });
    mockTicketService.deleteTicket.mockResolvedValue(true);
    mockTicketService.listAssignableAdmins.mockResolvedValue([ADMIN_PROFILE]);

    const patchRes = await patchTicketRoute(
      makeRequest(`/api/tickets/${SAMPLE_TICKET_ID}`, {
        method: "PATCH",
        body: { status: "in_progress", assignedTo: ADMIN_PROFILE.id },
      }),
      { params: Promise.resolve({ id: SAMPLE_TICKET_ID }) }
    );
    expect(patchRes.status).toBe(200);

    const deleteRes = await deleteTicketRoute(
      makeRequest(`/api/tickets/${SAMPLE_TICKET_ID}`, { method: "DELETE" }),
      { params: Promise.resolve({ id: SAMPLE_TICKET_ID }) }
    );
    expect(deleteRes.status).toBe(200);

    const adminsRes = await getAdmins(makeRequest("/api/admin/admins"));
    expect(adminsRes.status).toBe(200);
    expect((await adminsRes.json()).admins).toHaveLength(1);
  });

  it("handles GET/POST comments and GET /api/dashboard with no-store headers", async () => {
    mockRequireAuthenticatedUser.mockResolvedValue({
      supabase: {},
      user: { id: EMPLOYEE_PROFILE.id },
      profile: EMPLOYEE_PROFILE,
    });
    mockTicketService.listTicketComments.mockResolvedValue([SAMPLE_COMMENT]);
    mockTicketService.createTicketComment.mockResolvedValue(SAMPLE_COMMENT);
    mockTicketService.getDashboardStats.mockResolvedValue(SAMPLE_STATS);

    const listRes = await getCommentsRoute(
      makeRequest(`/api/tickets/${SAMPLE_TICKET_ID}/comments`),
      { params: Promise.resolve({ id: SAMPLE_TICKET_ID }) }
    );
    expect(listRes.status).toBe(200);
    expect(listRes.headers.get("cache-control")).toMatch(/no-store/i);

    const postRes = await postCommentRoute(
      makeRequest(`/api/tickets/${SAMPLE_TICKET_ID}/comments`, {
        method: "POST",
        body: { body: "Follow up" },
      }),
      { params: Promise.resolve({ id: SAMPLE_TICKET_ID }) }
    );
    expect(postRes.status).toBe(201);

    const dashRes = await getDashboard(makeRequest("/api/dashboard"));
    expect(dashRes.status).toBe(200);
    expect(dashRes.headers.get("cache-control")).toMatch(/no-store/i);
    expect((await dashRes.json()).stats).toEqual(SAMPLE_STATS);
  });
});

import type { SupabaseClient } from "@supabase/supabase-js";
import { describe, expect, it, vi } from "vitest";
import {
  createTicket,
  createTicketComment,
  getDashboardStats,
  updateTicket,
} from "@/features/tickets/services/ticketService";
import {
  ADMIN_PROFILE,
  EMPLOYEE_PROFILE,
  SAMPLE_TICKET_ID,
} from "../fixtures/tickets";

function createTicketRow(overrides: Record<string, unknown> = {}) {
  return {
    id: SAMPLE_TICKET_ID,
    title: "VPN disconnects",
    description: "Drops every 15 minutes",
    priority: "high",
    status: "open",
    created_by: EMPLOYEE_PROFILE.id,
    assigned_to: null,
    created_at: "2026-12-22T08:00:00.000Z",
    updated_at: "2026-12-22T08:00:00.000Z",
    creator: { full_name: EMPLOYEE_PROFILE.fullName, role: "employee" },
    assignee: null,
    ...overrides,
  };
}

describe("ticketService business logic", () => {
  it("createTicket always forces status='open', created_by=userId, and assigned_to=null", async () => {
    const insertSpy = vi.fn().mockReturnValue({
      select: () => ({
        single: async () => ({ data: createTicketRow(), error: null }),
      }),
    });
    const supabase = {
      from: () => ({ insert: insertSpy }),
    } as unknown as SupabaseClient;

    const ticket = await createTicket(supabase, EMPLOYEE_PROFILE.id, {
      title: "VPN disconnects",
      description: "Drops every 15 minutes",
      priority: "high",
    });

    expect(insertSpy).toHaveBeenCalledWith({
      title: "VPN disconnects",
      description: "Drops every 15 minutes",
      priority: "high",
      status: "open",
      created_by: EMPLOYEE_PROFILE.id,
      assigned_to: null,
    });
    expect(ticket.assignedTo).toBeNull();
    expect(ticket.assignedToName).toBeNull();
    expect(ticket.createdByName).toBe(EMPLOYEE_PROFILE.fullName);
  });

  it("updateTicket rejects assigning a ticket to a non-admin profile", async () => {
    const supabase = {
      from: (table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: EMPLOYEE_PROFILE.id, role: "employee" },
                  error: null,
                }),
              }),
            }),
          };
        }
        throw new Error(`Unexpected table ${table}`);
      },
    } as unknown as SupabaseClient;

    await expect(
      updateTicket(supabase, SAMPLE_TICKET_ID, {
        assignedTo: EMPLOYEE_PROFILE.id,
      })
    ).rejects.toMatchObject({
      status: 400,
      code: "INVALID_ASSIGNEE",
    });
  });

  it("updateTicket updates allowed fields when assignee is an admin", async () => {
    const updateSpy = vi.fn().mockReturnValue({
      eq: () => ({
        select: () => ({
          maybeSingle: async () => ({
            data: createTicketRow({
              status: "in_progress",
              priority: "critical",
              assigned_to: ADMIN_PROFILE.id,
              assignee: { full_name: ADMIN_PROFILE.fullName, role: "admin" },
            }),
            error: null,
          }),
        }),
      }),
    });

    const supabase = {
      from: (table: string) => {
        if (table === "profiles") {
          return {
            select: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: { id: ADMIN_PROFILE.id, role: "admin" },
                  error: null,
                }),
              }),
            }),
          };
        }
        return { update: updateSpy };
      },
    } as unknown as SupabaseClient;

    const updated = await updateTicket(supabase, SAMPLE_TICKET_ID, {
      status: "in_progress",
      priority: "critical",
      assignedTo: ADMIN_PROFILE.id,
    });

    expect(updateSpy).toHaveBeenCalledWith({
      status: "in_progress",
      priority: "critical",
      assigned_to: ADMIN_PROFILE.id,
    });
    expect(updated?.assignedToName).toBe(ADMIN_PROFILE.fullName);
  });

  it("createTicketComment returns null when ticket is inaccessible or missing", async () => {
    const supabase = {
      from: () => ({
        select: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
      }),
    } as unknown as SupabaseClient;

    const result = await createTicketComment(
      supabase,
      SAMPLE_TICKET_ID,
      EMPLOYEE_PROFILE.id,
      { body: "Should not insert" }
    );
    expect(result).toBeNull();
  });

  it("getDashboardStats aggregates ticket counts accurately", async () => {
    const supabase = {
      from: () => ({
        select: async () => ({
          data: [
            { status: "open" },
            { status: "open" },
            { status: "in_progress" },
            { status: "resolved" },
          ],
          error: null,
        }),
      }),
    } as unknown as SupabaseClient;

    const stats = await getDashboardStats(supabase);
    expect(stats).toEqual({ total: 4, open: 2, inProgress: 1, resolved: 1 });
  });

  it("maps PostgreSQL 42501 permission denied error to 403 FORBIDDEN", async () => {
    const consoleSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const supabase = {
      from: () => ({
        select: async () => ({
          data: null,
          error: { code: "42501", message: "permission denied for table tickets" },
        }),
      }),
    } as unknown as SupabaseClient;

    await expect(getDashboardStats(supabase)).rejects.toMatchObject({
      status: 403,
      code: "FORBIDDEN",
    });
    consoleSpy.mockRestore();
  });
});

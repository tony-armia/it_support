import { describe, expect, it } from "vitest";
import {
  isValidUuid,
  validateCreateCommentPayload,
  validateCreateTicketPayload,
  validateStatusFilter,
  validateUpdateTicketPayload,
} from "@/lib/validation/tickets";

describe("isValidUuid", () => {
  it("accepts valid UUID strings", () => {
    expect(isValidUuid("550e8400-e29b-41d4-a716-446655440000")).toBe(true);
    expect(isValidUuid("AAAAAAAA-BBBB-CCCC-DDDD-EEEEEEEEEEEE")).toBe(true);
  });

  it("rejects non-UUID strings", () => {
    expect(isValidUuid("TKT-1001")).toBe(false);
    expect(isValidUuid("")).toBe(false);
    expect(isValidUuid("not-a-uuid")).toBe(false);
    expect(isValidUuid("550e8400-e29b-41d4-a716-44665544000")).toBe(false);
  });
});

describe("validateStatusFilter", () => {
  it("defaults null or empty value to all", () => {
    expect(validateStatusFilter(null)).toEqual({ ok: true, value: "all" });
    expect(validateStatusFilter("")).toEqual({ ok: true, value: "all" });
    expect(validateStatusFilter("all")).toEqual({ ok: true, value: "all" });
  });

  it("accepts valid ticket statuses", () => {
    expect(validateStatusFilter("open")).toEqual({ ok: true, value: "open" });
    expect(validateStatusFilter("in_progress")).toEqual({
      ok: true,
      value: "in_progress",
    });
    expect(validateStatusFilter("resolved")).toEqual({
      ok: true,
      value: "resolved",
    });
  });

  it("rejects invalid statuses", () => {
    const result = validateStatusFilter("closed");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors.status).toBeDefined();
    }
  });
});

describe("validateCreateTicketPayload", () => {
  it("accepts and trims a valid payload", () => {
    expect(
      validateCreateTicketPayload({
        title: "  VPN drops on macOS  ",
        description: "  Disconnects every 15 minutes.  ",
        priority: "high",
      })
    ).toEqual({
      ok: true,
      value: {
        title: "VPN drops on macOS",
        description: "Disconnects every 15 minutes.",
        priority: "high",
      },
    });
  });

  it("rejects missing, blank, and invalid fields", () => {
    const result = validateCreateTicketPayload({
      title: "   ",
      description: "",
      priority: "urgent",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors.title).toBeDefined();
      expect(result.fieldErrors.description).toBeDefined();
      expect(result.fieldErrors.priority).toBeDefined();
    }
  });

  it("rejects unauthorized fields such as created_by, status, role, and assigned_to", () => {
    const result = validateCreateTicketPayload({
      title: "Laptop issue",
      description: "Screen flickers",
      priority: "medium",
      created_by: "00000000-0000-0000-0000-000000000000",
      status: "resolved",
      role: "admin",
      assigned_to: "00000000-0000-0000-0000-000000000001",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors.created_by).toBeDefined();
      expect(result.fieldErrors.status).toBeDefined();
      expect(result.fieldErrors.role).toBeDefined();
      expect(result.fieldErrors.assigned_to).toBeDefined();
    }
  });

  it("rejects non-object payloads", () => {
    expect(validateCreateTicketPayload(null).ok).toBe(false);
    expect(validateCreateTicketPayload([]).ok).toBe(false);
    expect(validateCreateTicketPayload("text").ok).toBe(false);
  });

  it("enforces max length limits", () => {
    const result = validateCreateTicketPayload({
      title: "a".repeat(151),
      description: "b".repeat(2001),
      priority: "low",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors.title).toBeDefined();
      expect(result.fieldErrors.description).toBeDefined();
    }
  });
});

describe("validateUpdateTicketPayload", () => {
  it("accepts status, priority, and assignedTo updates individually or together", () => {
    expect(validateUpdateTicketPayload({ status: "in_progress" })).toEqual({
      ok: true,
      value: { status: "in_progress" },
    });
    expect(validateUpdateTicketPayload({ priority: "critical" })).toEqual({
      ok: true,
      value: { priority: "critical" },
    });
    expect(
      validateUpdateTicketPayload({
        assignedTo: "550e8400-e29b-41d4-a716-446655440000",
      })
    ).toEqual({
      ok: true,
      value: { assignedTo: "550e8400-e29b-41d4-a716-446655440000" },
    });
    expect(validateUpdateTicketPayload({ assignedTo: null })).toEqual({
      ok: true,
      value: { assignedTo: null },
    });
  });

  it("rejects empty payloads", () => {
    expect(validateUpdateTicketPayload({}).ok).toBe(false);
  });

  it("rejects unauthorized field updates", () => {
    const result = validateUpdateTicketPayload({
      status: "resolved",
      title: "Hijacked title",
      created_by: "00000000-0000-0000-0000-000000000000",
      role: "admin",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors.title).toBeDefined();
      expect(result.fieldErrors.created_by).toBeDefined();
      expect(result.fieldErrors.role).toBeDefined();
    }
  });

  it("rejects invalid status, priority, and assignedTo values", () => {
    const result = validateUpdateTicketPayload({
      status: "closed",
      priority: "urgent",
      assignedTo: "not-a-uuid",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors.status).toBeDefined();
      expect(result.fieldErrors.priority).toBeDefined();
      expect(result.fieldErrors.assignedTo).toBeDefined();
    }
  });
});

describe("validateCreateCommentPayload", () => {
  it("accepts and trims a valid comment body", () => {
    expect(validateCreateCommentPayload({ body: "  Checking logs.  " })).toEqual(
      {
        ok: true,
        value: { body: "Checking logs." },
      }
    );
  });

  it("rejects blank comments and disallowed fields", () => {
    const result = validateCreateCommentPayload({
      body: "   ",
      author_id: "00000000-0000-0000-0000-000000000000",
      ticket_id: "00000000-0000-0000-0000-000000000001",
    });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.fieldErrors.body).toBeDefined();
      expect(result.fieldErrors.author_id).toBeDefined();
      expect(result.fieldErrors.ticket_id).toBeDefined();
    }
  });
});

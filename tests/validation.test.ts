import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  isValidUuid,
  validateCreateCommentPayload,
  validateCreateTicketPayload,
  validateStatusFilter,
  validateUpdateTicketPayload,
} from "../src/lib/validation/tickets.ts";

describe("isValidUuid", () => {
  it("accepts valid UUID strings", () => {
    assert.equal(isValidUuid("550e8400-e29b-41d4-a716-446655440000"), true);
    assert.equal(isValidUuid("AAAAAAAA-BBBB-CCCC-DDDD-EEEEEEEEEEEE"), true);
  });

  it("rejects non-UUID strings", () => {
    assert.equal(isValidUuid("TKT-1001"), false);
    assert.equal(isValidUuid(""), false);
    assert.equal(isValidUuid("not-a-uuid"), false);
    assert.equal(isValidUuid("550e8400-e29b-41d4-a716-44665544000"), false);
  });
});

describe("validateStatusFilter", () => {
  it("defaults null or empty value to all", () => {
    assert.deepEqual(validateStatusFilter(null), { ok: true, value: "all" });
    assert.deepEqual(validateStatusFilter(""), { ok: true, value: "all" });
    assert.deepEqual(validateStatusFilter("all"), { ok: true, value: "all" });
  });

  it("accepts valid ticket statuses", () => {
    assert.deepEqual(validateStatusFilter("open"), { ok: true, value: "open" });
    assert.deepEqual(validateStatusFilter("in_progress"), {
      ok: true,
      value: "in_progress",
    });
    assert.deepEqual(validateStatusFilter("resolved"), {
      ok: true,
      value: "resolved",
    });
  });

  it("rejects invalid statuses", () => {
    const result = validateStatusFilter("closed");
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.ok(result.fieldErrors.status);
    }
  });
});

describe("validateCreateTicketPayload", () => {
  it("accepts and trims a valid payload", () => {
    const result = validateCreateTicketPayload({
      title: "  VPN drops on macOS  ",
      description: "  Disconnects every 15 minutes.  ",
      priority: "high",
    });
    assert.deepEqual(result, {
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
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.ok(result.fieldErrors.title);
      assert.ok(result.fieldErrors.description);
      assert.ok(result.fieldErrors.priority);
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
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.ok(result.fieldErrors.created_by);
      assert.ok(result.fieldErrors.status);
      assert.ok(result.fieldErrors.role);
      assert.ok(result.fieldErrors.assigned_to);
    }
  });

  it("rejects non-object payloads", () => {
    assert.equal(validateCreateTicketPayload(null).ok, false);
    assert.equal(validateCreateTicketPayload([]).ok, false);
    assert.equal(validateCreateTicketPayload("text").ok, false);
  });

  it("enforces max length limits", () => {
    const result = validateCreateTicketPayload({
      title: "a".repeat(151),
      description: "b".repeat(2001),
      priority: "low",
    });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.ok(result.fieldErrors.title);
      assert.ok(result.fieldErrors.description);
    }
  });
});

describe("validateUpdateTicketPayload", () => {
  it("accepts status, priority, and assignedTo updates individually or together", () => {
    assert.deepEqual(validateUpdateTicketPayload({ status: "in_progress" }), {
      ok: true,
      value: { status: "in_progress" },
    });
    assert.deepEqual(validateUpdateTicketPayload({ priority: "critical" }), {
      ok: true,
      value: { priority: "critical" },
    });
    assert.deepEqual(
      validateUpdateTicketPayload({
        assignedTo: "550e8400-e29b-41d4-a716-446655440000",
      }),
      {
        ok: true,
        value: { assignedTo: "550e8400-e29b-41d4-a716-446655440000" },
      }
    );
    assert.deepEqual(validateUpdateTicketPayload({ assignedTo: null }), {
      ok: true,
      value: { assignedTo: null },
    });
  });

  it("rejects empty update payloads", () => {
    assert.equal(validateUpdateTicketPayload({}).ok, false);
  });

  it("rejects unauthorized field updates", () => {
    const result = validateUpdateTicketPayload({
      status: "resolved",
      title: "Hijacked title",
      created_by: "00000000-0000-0000-0000-000000000000",
      role: "admin",
    });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.ok(result.fieldErrors.title);
      assert.ok(result.fieldErrors.created_by);
      assert.ok(result.fieldErrors.role);
    }
  });

  it("rejects invalid status, priority, and assignedTo values", () => {
    const result = validateUpdateTicketPayload({
      status: "closed",
      priority: "urgent",
      assignedTo: "not-a-uuid",
    });
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.ok(result.fieldErrors.status);
      assert.ok(result.fieldErrors.priority);
      assert.ok(result.fieldErrors.assignedTo);
    }
  });
});

describe("validateCreateCommentPayload", () => {
  it("accepts and trims a valid comment body", () => {
    assert.deepEqual(
      validateCreateCommentPayload({ body: "  Checking logs.  " }),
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
    assert.equal(result.ok, false);
    if (!result.ok) {
      assert.ok(result.fieldErrors.body);
      assert.ok(result.fieldErrors.author_id);
      assert.ok(result.fieldErrors.ticket_id);
    }
  });
});

import type {
  CreateCommentInput,
  CreateTicketInput,
  TicketPriority,
  TicketStatus,
  TicketStatusFilter,
  UpdateTicketInput,
} from "../../types/ticket";

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const VALID_PRIORITIES = new Set<TicketPriority>([
  "low",
  "medium",
  "high",
  "critical",
]);

const VALID_STATUSES = new Set<TicketStatus>([
  "open",
  "in_progress",
  "resolved",
]);

const ALLOWED_CREATE_TICKET_KEYS = new Set(["title", "description", "priority"]);
const ALLOWED_UPDATE_TICKET_KEYS = new Set(["status", "priority", "assignedTo"]);
const ALLOWED_CREATE_COMMENT_KEYS = new Set(["body"]);

export type ValidationResult<T> =
  | { ok: true; value: T }
  | { ok: false; message: string; fieldErrors: Record<string, string> };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isValidUuid(value: string): boolean {
  return UUID_REGEX.test(value);
}

export function validateStatusFilter(
  rawValue: string | null
): ValidationResult<TicketStatusFilter> {
  if (rawValue === null || rawValue === "" || rawValue === "all") {
    return { ok: true, value: "all" };
  }

  if (VALID_STATUSES.has(rawValue as TicketStatus)) {
    return { ok: true, value: rawValue as TicketStatus };
  }

  return {
    ok: false,
    message: "Invalid status filter.",
    fieldErrors: {
      status: "Status must be one of: all, open, in_progress, resolved.",
    },
  };
}

export function validateCreateTicketPayload(
  payload: unknown
): ValidationResult<CreateTicketInput> {
  if (!isPlainObject(payload)) {
    return {
      ok: false,
      message: "Request body must be a JSON object.",
      fieldErrors: {},
    };
  }

  const fieldErrors: Record<string, string> = {};

  for (const key of Object.keys(payload)) {
    if (!ALLOWED_CREATE_TICKET_KEYS.has(key)) {
      fieldErrors[key] = `Field "${key}" is not allowed when creating a ticket.`;
    }
  }

  const rawTitle = payload.title;
  const trimmedTitle = typeof rawTitle === "string" ? rawTitle.trim() : "";
  if (typeof rawTitle !== "string" || !trimmedTitle) {
    fieldErrors.title = "Title is required.";
  } else if (trimmedTitle.length > 150) {
    fieldErrors.title = "Title must be 150 characters or fewer.";
  }

  const rawDescription = payload.description;
  const trimmedDescription =
    typeof rawDescription === "string" ? rawDescription.trim() : "";
  if (typeof rawDescription !== "string" || !trimmedDescription) {
    fieldErrors.description = "Description is required.";
  } else if (trimmedDescription.length > 2000) {
    fieldErrors.description = "Description must be 2000 characters or fewer.";
  }

  const rawPriority = payload.priority;
  if (
    typeof rawPriority !== "string" ||
    !VALID_PRIORITIES.has(rawPriority as TicketPriority)
  ) {
    fieldErrors.priority =
      "Priority must be one of: low, medium, high, critical.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      message: "Invalid ticket payload.",
      fieldErrors,
    };
  }

  return {
    ok: true,
    value: {
      title: trimmedTitle,
      description: trimmedDescription,
      priority: rawPriority as TicketPriority,
    },
  };
}

export function validateUpdateTicketPayload(
  payload: unknown
): ValidationResult<UpdateTicketInput> {
  if (!isPlainObject(payload)) {
    return {
      ok: false,
      message: "Request body must be a JSON object.",
      fieldErrors: {},
    };
  }

  const keys = Object.keys(payload);
  if (keys.length === 0) {
    return {
      ok: false,
      message: "Provide at least one updatable field: status, priority, or assignedTo.",
      fieldErrors: {},
    };
  }

  const fieldErrors: Record<string, string> = {};

  for (const key of keys) {
    if (!ALLOWED_UPDATE_TICKET_KEYS.has(key)) {
      fieldErrors[key] = `Field "${key}" cannot be updated via this endpoint.`;
    }
  }

  const value: UpdateTicketInput = {};

  if ("status" in payload) {
    const rawStatus = payload.status;
    if (
      typeof rawStatus !== "string" ||
      !VALID_STATUSES.has(rawStatus as TicketStatus)
    ) {
      fieldErrors.status = "Status must be one of: open, in_progress, resolved.";
    } else {
      value.status = rawStatus as TicketStatus;
    }
  }

  if ("priority" in payload) {
    const rawPriority = payload.priority;
    if (
      typeof rawPriority !== "string" ||
      !VALID_PRIORITIES.has(rawPriority as TicketPriority)
    ) {
      fieldErrors.priority =
        "Priority must be one of: low, medium, high, critical.";
    } else {
      value.priority = rawPriority as TicketPriority;
    }
  }

  if ("assignedTo" in payload) {
    const rawAssignee = payload.assignedTo;
    if (rawAssignee === null) {
      value.assignedTo = null;
    } else if (typeof rawAssignee === "string" && isValidUuid(rawAssignee)) {
      value.assignedTo = rawAssignee;
    } else {
      fieldErrors.assignedTo = "assignedTo must be a valid UUID or null.";
    }
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      message: "Invalid ticket update payload.",
      fieldErrors,
    };
  }

  return {
    ok: true,
    value,
  };
}

export function validateCreateCommentPayload(
  payload: unknown
): ValidationResult<CreateCommentInput> {
  if (!isPlainObject(payload)) {
    return {
      ok: false,
      message: "Request body must be a JSON object.",
      fieldErrors: {},
    };
  }

  const fieldErrors: Record<string, string> = {};

  for (const key of Object.keys(payload)) {
    if (!ALLOWED_CREATE_COMMENT_KEYS.has(key)) {
      fieldErrors[key] = `Field "${key}" is not allowed when adding a comment.`;
    }
  }

  const rawBody = payload.body;
  const trimmedBody = typeof rawBody === "string" ? rawBody.trim() : "";
  if (typeof rawBody !== "string" || !trimmedBody) {
    fieldErrors.body = "Comment body is required.";
  } else if (trimmedBody.length > 2000) {
    fieldErrors.body = "Comment must be 2000 characters or fewer.";
  }

  if (Object.keys(fieldErrors).length > 0) {
    return {
      ok: false,
      message: "Invalid comment payload.",
      fieldErrors,
    };
  }

  return {
    ok: true,
    value: {
      body: trimmedBody,
    },
  };
}

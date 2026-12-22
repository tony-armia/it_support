import type { SupabaseClient } from "@supabase/supabase-js";
import { ApiError } from "@/lib/api/errors";
import type { UserProfile, UserRole } from "@/types/auth";
import type {
  CreateCommentInput,
  CreateTicketInput,
  DashboardStats,
  Ticket,
  TicketComment,
  TicketPriority,
  TicketStatus,
  TicketStatusFilter,
  UpdateTicketInput,
} from "@/types/ticket";

interface ProfileSummary {
  full_name: string;
  role: UserRole;
}

interface TicketRow {
  id: string;
  title: string;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  created_by: string;
  assigned_to: string | null;
  created_at: string;
  updated_at: string;
  creator: ProfileSummary | ProfileSummary[] | null;
  assignee: ProfileSummary | ProfileSummary[] | null;
}

interface CommentRow {
  id: string;
  ticket_id: string;
  author_id: string;
  body: string;
  created_at: string;
  updated_at: string;
  author: ProfileSummary | ProfileSummary[] | null;
}

interface AdminProfileRow {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
}

const TICKET_SELECT =
  "id, title, description, priority, status, created_by, assigned_to, created_at, updated_at, creator:profiles!tickets_created_by_fkey(full_name, role), assignee:profiles!tickets_assigned_to_fkey(full_name, role)";

const COMMENT_SELECT =
  "id, ticket_id, author_id, body, created_at, updated_at, author:profiles!comments_author_id_fkey(full_name, role)";

function unwrapRelation<T>(value: T | T[] | null | undefined): T | null {
  if (!value) return null;
  return Array.isArray(value) ? (value[0] ?? null) : value;
}

function mapTicketRow(row: TicketRow): Ticket {
  const creator = unwrapRelation(row.creator);
  const assignee = unwrapRelation(row.assignee);

  return {
    id: row.id,
    title: row.title,
    description: row.description,
    priority: row.priority,
    status: row.status,
    createdBy: row.created_by,
    createdByName: creator?.full_name ?? "Employee",
    assignedTo: row.assigned_to,
    assignedToName: row.assigned_to
      ? (assignee?.full_name ?? "Support Staff")
      : null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapCommentRow(row: CommentRow): TicketComment {
  const author = unwrapRelation(row.author);

  return {
    id: row.id,
    ticketId: row.ticket_id,
    authorId: row.author_id,
    authorName: author?.full_name ?? "Support Staff",
    authorRole: author?.role ?? null,
    body: row.body,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function throwDatabaseError(
  context: string,
  error: { code?: string; message?: string }
): never {
  console.error(`[Database Error: ${context}]`, {
    code: error.code,
    message: error.message,
  });

  if (error.code === "42501") {
    throw new ApiError(
      403,
      "FORBIDDEN",
      "You do not have permission to perform this action."
    );
  }

  if (error.code === "23514") {
    throw new ApiError(400, "CONSTRAINT_VIOLATION", "Invalid field value.");
  }

  throw new ApiError(500, "DATABASE_ERROR", "Database operation failed.");
}

export async function listTickets(
  supabase: SupabaseClient,
  statusFilter: TicketStatusFilter
): Promise<Ticket[]> {
  let query = supabase
    .from("tickets")
    .select(TICKET_SELECT)
    .order("created_at", { ascending: false });

  if (statusFilter !== "all") {
    query = query.eq("status", statusFilter);
  }

  const { data, error } = await query;

  if (error) {
    throwDatabaseError("listTickets", error);
  }

  return ((data ?? []) as unknown as TicketRow[]).map(mapTicketRow);
}

export async function getTicketById(
  supabase: SupabaseClient,
  ticketId: string
): Promise<Ticket | null> {
  const { data, error } = await supabase
    .from("tickets")
    .select(TICKET_SELECT)
    .eq("id", ticketId)
    .maybeSingle();

  if (error) {
    throwDatabaseError("getTicketById", error);
  }

  if (!data) {
    return null;
  }

  return mapTicketRow(data as unknown as TicketRow);
}

export async function createTicket(
  supabase: SupabaseClient,
  userId: string,
  input: CreateTicketInput
): Promise<Ticket> {
  const { data, error } = await supabase
    .from("tickets")
    .insert({
      title: input.title,
      description: input.description,
      priority: input.priority,
      status: "open",
      created_by: userId,
      assigned_to: null,
    })
    .select(TICKET_SELECT)
    .single();

  if (error) {
    throwDatabaseError("createTicket", error);
  }

  return mapTicketRow(data as unknown as TicketRow);
}

export async function updateTicket(
  supabase: SupabaseClient,
  ticketId: string,
  input: UpdateTicketInput
): Promise<Ticket | null> {
  if (input.assignedTo !== undefined && input.assignedTo !== null) {
    const { data: assignee, error: assigneeError } = await supabase
      .from("profiles")
      .select("id, role")
      .eq("id", input.assignedTo)
      .maybeSingle<{ id: string; role: UserRole }>();

    if (assigneeError) {
      throwDatabaseError("verifyTicketAssignee", assigneeError);
    }

    if (!assignee || assignee.role !== "admin") {
      throw new ApiError(
        400,
        "INVALID_ASSIGNEE",
        "Tickets can only be assigned to an administrator account.",
        { assignedTo: "Select a valid administrator." }
      );
    }
  }

  const updateFields: {
    status?: TicketStatus;
    priority?: TicketPriority;
    assigned_to?: string | null;
  } = {};

  if (input.status !== undefined) updateFields.status = input.status;
  if (input.priority !== undefined) updateFields.priority = input.priority;
  if (input.assignedTo !== undefined) updateFields.assigned_to = input.assignedTo;

  const { data, error } = await supabase
    .from("tickets")
    .update(updateFields)
    .eq("id", ticketId)
    .select(TICKET_SELECT)
    .maybeSingle();

  if (error) {
    throwDatabaseError("updateTicket", error);
  }

  if (!data) {
    return null;
  }

  return mapTicketRow(data as unknown as TicketRow);
}

export async function deleteTicket(
  supabase: SupabaseClient,
  ticketId: string
): Promise<boolean> {
  const { data, error } = await supabase
    .from("tickets")
    .delete()
    .eq("id", ticketId)
    .select("id")
    .maybeSingle();

  if (error) {
    throwDatabaseError("deleteTicket", error);
  }

  return Boolean(data);
}

export async function listTicketComments(
  supabase: SupabaseClient,
  ticketId: string
): Promise<TicketComment[] | null> {
  const ticket = await getTicketById(supabase, ticketId);
  if (!ticket) {
    return null;
  }

  const { data, error } = await supabase
    .from("comments")
    .select(COMMENT_SELECT)
    .eq("ticket_id", ticketId)
    .order("created_at", { ascending: true });

  if (error) {
    throwDatabaseError("listTicketComments", error);
  }

  return ((data ?? []) as unknown as CommentRow[]).map(mapCommentRow);
}

export async function createTicketComment(
  supabase: SupabaseClient,
  ticketId: string,
  authorId: string,
  input: CreateCommentInput
): Promise<TicketComment | null> {
  const ticket = await getTicketById(supabase, ticketId);
  if (!ticket) {
    return null;
  }

  const { data, error } = await supabase
    .from("comments")
    .insert({
      ticket_id: ticketId,
      author_id: authorId,
      body: input.body,
    })
    .select(COMMENT_SELECT)
    .single();

  if (error) {
    throwDatabaseError("createTicketComment", error);
  }

  return mapCommentRow(data as unknown as CommentRow);
}

export async function getDashboardStats(
  supabase: SupabaseClient
): Promise<DashboardStats> {
  // RLS automatically scopes rows to the signed-in employee's tickets or all
  // tickets for administrators.
  const { data, error } = await supabase.from("tickets").select("status");

  if (error) {
    throwDatabaseError("getDashboardStats", error);
  }

  const stats: DashboardStats = {
    total: 0,
    open: 0,
    inProgress: 0,
    resolved: 0,
  };

  for (const row of (data ?? []) as { status: TicketStatus }[]) {
    stats.total += 1;
    if (row.status === "open") stats.open += 1;
    else if (row.status === "in_progress") stats.inProgress += 1;
    else if (row.status === "resolved") stats.resolved += 1;
  }

  return stats;
}

export async function listAssignableAdmins(
  supabase: SupabaseClient
): Promise<UserProfile[]> {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, full_name, email, role")
    .eq("role", "admin")
    .order("full_name", { ascending: true });

  if (error) {
    throwDatabaseError("listAssignableAdmins", error);
  }

  return ((data ?? []) as AdminProfileRow[]).map((row) => ({
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    role: row.role,
  }));
}

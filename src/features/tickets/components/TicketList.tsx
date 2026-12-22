"use client";

import { useState, type FormEvent } from "react";
import {
  ClientApiError,
  createTicketCommentRequest,
  fetchTicketComments,
} from "@/features/tickets/api/ticketsApi";
import type { UserProfile } from "@/types/auth";
import {
  PRIORITY_LABELS,
  PRIORITY_OPTIONS,
  STATUS_FILTER_OPTIONS,
  STATUS_LABELS,
  STATUS_OPTIONS,
  type Ticket,
  type TicketComment,
  type TicketPriority,
  type TicketStatus,
  type TicketStatusFilter,
  type UpdateTicketInput,
} from "@/types/ticket";

interface TicketListProps {
  tickets: Ticket[];
  totalCount: number;
  isTotalLoading?: boolean;
  statusFilter: TicketStatusFilter;
  isAdmin: boolean;
  admins: UserProfile[];
  isLoading: boolean;
  errorMessage: string | null;
  updatingTicketId: string | null;
  deletingTicketId: string | null;
  onRetry: () => void;
  onStatusFilterChange: (filter: TicketStatusFilter) => void;
  onUpdateTicket: (ticketId: string, input: UpdateTicketInput) => Promise<void>;
  onDeleteTicket: (ticketId: string) => Promise<void>;
}

const PRIORITY_STYLES: Record<TicketPriority, string> = {
  low: "bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300",
  medium: "bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300",
  high: "bg-amber-50 text-amber-800 dark:bg-amber-950 dark:text-amber-300",
  critical: "bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300",
};

const STATUS_STYLES: Record<TicketStatus, string> = {
  open: "bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300",
  in_progress:
    "bg-violet-50 text-violet-700 dark:bg-violet-950 dark:text-violet-300",
  resolved:
    "bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300",
};

function formatDate(isoDate: string): string {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(isoDate));
}

function shortId(id: string): string {
  return id.length > 8 ? id.slice(0, 8) : id;
}

interface CommentsSectionProps {
  ticketId: string;
}

function TicketCommentsSection({ ticketId }: CommentsSectionProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [comments, setComments] = useState<TicketComment[]>([]);
  const [hasLoaded, setHasLoaded] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [isPosting, setIsPosting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);

  async function loadComments() {
    setIsLoading(true);
    setErrorMessage(null);
    try {
      const data = await fetchTicketComments(ticketId);
      setComments(data.comments);
      setHasLoaded(true);
    } catch (error) {
      setErrorMessage(
        error instanceof ClientApiError
          ? error.message
          : "Failed to load comments."
      );
    } finally {
      setIsLoading(false);
    }
  }

  function handleToggle() {
    const nextOpen = !isOpen;
    setIsOpen(nextOpen);
    if (nextOpen && !hasLoaded && !isLoading) {
      void loadComments();
    }
  }

  async function handleAddComment(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    const trimmed = draft.trim();
    if (!trimmed) {
      setFormError("Comment body is required.");
      return;
    }
    if (trimmed.length > 2000) {
      setFormError("Comment must be 2000 characters or fewer.");
      return;
    }

    setIsPosting(true);
    try {
      const { comment } = await createTicketCommentRequest(ticketId, {
        body: trimmed,
      });
      setComments((prev) => [...prev, comment]);
      setDraft("");
      setFormSuccess("Comment added.");
    } catch (error) {
      setFormError(
        error instanceof ClientApiError
          ? error.message
          : "Failed to post comment."
      );
    } finally {
      setIsPosting(false);
    }
  }

  return (
    <div className="mt-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
      <button
        type="button"
        onClick={handleToggle}
        aria-expanded={isOpen}
        className="text-xs font-medium text-zinc-700 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100"
      >
        {isOpen
          ? "Hide comments"
          : hasLoaded
            ? `Comments (${comments.length})`
            : "Comments"}
      </button>

      {isOpen && (
        <div className="mt-3 space-y-3">
          {isLoading ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Loading comments...
            </p>
          ) : errorMessage ? (
            <div className="flex items-center justify-between gap-2 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300">
              <span>{errorMessage}</span>
              <button
                type="button"
                onClick={() => void loadComments()}
                className="underline"
              >
                Retry
              </button>
            </div>
          ) : comments.length === 0 ? (
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              No comments yet.
            </p>
          ) : (
            <ul className="space-y-2">
              {comments.map((comment) => (
                <li
                  key={comment.id}
                  className="rounded-md border border-zinc-200 bg-white p-2.5 text-xs dark:border-zinc-800 dark:bg-zinc-900"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-medium text-zinc-800 dark:text-zinc-200">
                      {comment.authorName}
                      {comment.authorRole === "admin" ? " · Admin" : ""}
                    </span>
                    <span className="text-zinc-500 dark:text-zinc-400">
                      {formatDate(comment.createdAt)}
                    </span>
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-zinc-700 dark:text-zinc-300">
                    {comment.body}
                  </p>
                </li>
              ))}
            </ul>
          )}

          <form onSubmit={handleAddComment} noValidate className="space-y-2">
            <label htmlFor={`comment-${ticketId}`} className="sr-only">
              Add a comment
            </label>
            <textarea
              id={`comment-${ticketId}`}
              rows={2}
              value={draft}
              onChange={(event) => {
                setDraft(event.target.value);
                if (formError && event.target.value.trim()) {
                  setFormError(null);
                }
              }}
              placeholder="Write a comment..."
              className="w-full rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-500 dark:focus:ring-zinc-800"
            />
            {formError && (
              <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                {formError}
              </p>
            )}
            {formSuccess && (
              <p
                role="status"
                className="text-xs text-emerald-700 dark:text-emerald-400"
              >
                {formSuccess}
              </p>
            )}
            <button
              type="submit"
              disabled={isPosting}
              className="rounded-md border border-zinc-300 bg-white px-3 py-1 text-xs font-medium text-zinc-800 hover:bg-zinc-100 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              {isPosting ? "Posting..." : "Add comment"}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

export function TicketList({
  tickets,
  totalCount,
  isTotalLoading = false,
  statusFilter,
  isAdmin,
  admins,
  isLoading,
  errorMessage,
  updatingTicketId,
  deletingTicketId,
  onRetry,
  onStatusFilterChange,
  onUpdateTicket,
  onDeleteTicket,
}: TicketListProps) {
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold">Tickets</h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            {isLoading
              ? "Loading tickets..."
              : isTotalLoading
                ? `Showing ${tickets.length} ticket${tickets.length === 1 ? "" : "s"}`
                : `Showing ${tickets.length} of ${totalCount} ticket${totalCount === 1 ? "" : "s"}`}
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter tickets by status"
          className="flex flex-wrap gap-1.5"
        >
          {STATUS_FILTER_OPTIONS.map((option) => {
            const isActive = statusFilter === option.value;
            return (
              <button
                key={option.value}
                type="button"
                aria-pressed={isActive}
                onClick={() => onStatusFilterChange(option.value)}
                className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
                  isActive
                    ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
                    : "border-zinc-200 bg-white text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-950 dark:text-zinc-300 dark:hover:bg-zinc-800"
                }`}
              >
                {option.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-4">
        {isLoading ? (
          <div className="rounded-md border border-dashed border-zinc-300 px-4 py-8 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
            Loading tickets...
          </div>
        ) : errorMessage ? (
          <div
            role="alert"
            className="rounded-md border border-red-200 bg-red-50 px-4 py-6 text-center dark:border-red-900 dark:bg-red-950/60"
          >
            <p className="text-sm font-medium text-red-700 dark:text-red-300">
              {errorMessage}
            </p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-3 rounded-md border border-red-300 px-3 py-1 text-xs font-medium text-red-700 hover:bg-red-100 dark:border-red-800 dark:text-red-300 dark:hover:bg-red-900/50"
            >
              Retry
            </button>
          </div>
        ) : totalCount === 0 && tickets.length === 0 ? (
          <div className="rounded-md border border-dashed border-zinc-300 px-4 py-8 text-center dark:border-zinc-700">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              No tickets yet
            </p>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              Use the form to create your first support ticket.
            </p>
          </div>
        ) : tickets.length === 0 ? (
          <div className="rounded-md border border-dashed border-zinc-300 px-4 py-8 text-center dark:border-zinc-700">
            <p className="text-sm font-medium text-zinc-800 dark:text-zinc-200">
              No matching tickets
            </p>
            <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-400">
              There are no tickets with status{" "}
              {statusFilter === "all"
                ? "matching this filter"
                : STATUS_LABELS[statusFilter]}
              .
            </p>
            <button
              type="button"
              onClick={() => onStatusFilterChange("all")}
              className="mt-3 rounded-md border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
            >
              Show all tickets
            </button>
          </div>
        ) : (
          <ul className="space-y-3">
            {tickets.map((ticket) => {
              const isBusy =
                updatingTicketId === ticket.id || deletingTicketId === ticket.id;
              const isConfirmingDelete = confirmDeleteId === ticket.id;

              return (
                <li
                  key={ticket.id}
                  className="rounded-md border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950"
                >
                  <div className="flex flex-col gap-3">
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          title={ticket.id}
                          className="font-mono text-xs text-zinc-500 dark:text-zinc-400"
                        >
                          #{shortId(ticket.id)}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-xs font-medium ${PRIORITY_STYLES[ticket.priority]}`}
                        >
                          {PRIORITY_LABELS[ticket.priority]}
                        </span>
                        <span
                          className={`rounded px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[ticket.status]}`}
                        >
                          {STATUS_LABELS[ticket.status]}
                        </span>
                        <span className="text-xs text-zinc-500 dark:text-zinc-400">
                          {ticket.assignedToName
                            ? `Assigned: ${ticket.assignedToName}`
                            : "Unassigned"}
                        </span>
                      </div>

                      <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                        {ticket.title}
                      </h3>
                      <p className="whitespace-pre-wrap text-sm text-zinc-600 dark:text-zinc-400">
                        {ticket.description}
                      </p>
                      <p className="pt-1 text-xs text-zinc-500 dark:text-zinc-400">
                        Created by {ticket.createdByName} ·{" "}
                        {formatDate(ticket.createdAt)}
                      </p>
                    </div>

                    {isAdmin && (
                      <div className="flex flex-wrap items-end gap-3 border-t border-zinc-200 pt-3 dark:border-zinc-800">
                        <div>
                          <label
                            htmlFor={`status-${ticket.id}`}
                            className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
                          >
                            Status
                          </label>
                          <select
                            id={`status-${ticket.id}`}
                            value={ticket.status}
                            disabled={isBusy}
                            onChange={(event) =>
                              void onUpdateTicket(ticket.id, {
                                status: event.target.value as TicketStatus,
                              })
                            }
                            className="mt-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs text-zinc-900 outline-none focus:border-zinc-500 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                          >
                            {STATUS_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor={`priority-${ticket.id}`}
                            className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
                          >
                            Priority
                          </label>
                          <select
                            id={`priority-${ticket.id}`}
                            value={ticket.priority}
                            disabled={isBusy}
                            onChange={(event) =>
                              void onUpdateTicket(ticket.id, {
                                priority: event.target.value as TicketPriority,
                              })
                            }
                            className="mt-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs text-zinc-900 outline-none focus:border-zinc-500 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                          >
                            {PRIORITY_OPTIONS.map((option) => (
                              <option key={option.value} value={option.value}>
                                {option.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor={`assignee-${ticket.id}`}
                            className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
                          >
                            Assigned to
                          </label>
                          <select
                            id={`assignee-${ticket.id}`}
                            value={ticket.assignedTo ?? ""}
                            disabled={isBusy}
                            onChange={(event) =>
                              void onUpdateTicket(ticket.id, {
                                assignedTo: event.target.value || null,
                              })
                            }
                            className="mt-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1 text-xs text-zinc-900 outline-none focus:border-zinc-500 disabled:opacity-60 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                          >
                            <option value="">Unassigned</option>
                            {admins.map((admin) => (
                              <option key={admin.id} value={admin.id}>
                                {admin.fullName}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="ml-auto flex items-center gap-2">
                          {isConfirmingDelete ? (
                            <>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => {
                                  setConfirmDeleteId(null);
                                  void onDeleteTicket(ticket.id);
                                }}
                                className="rounded-md bg-red-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-60"
                              >
                                {deletingTicketId === ticket.id
                                  ? "Deleting..."
                                  : "Confirm delete"}
                              </button>
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={() => setConfirmDeleteId(null)}
                                className="rounded-md border border-zinc-300 px-2.5 py-1 text-xs font-medium text-zinc-700 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-300 dark:hover:bg-zinc-800"
                              >
                                Cancel
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => setConfirmDeleteId(ticket.id)}
                              className="rounded-md border border-red-200 px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-60 dark:border-red-900 dark:text-red-300 dark:hover:bg-red-950/60"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  <TicketCommentsSection ticketId={ticket.id} />
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}

"use client";

import {
  PRIORITY_LABELS,
  STATUS_FILTER_OPTIONS,
  STATUS_LABELS,
  STATUS_OPTIONS,
  type Ticket,
  type TicketPriority,
  type TicketStatus,
  type TicketStatusFilter,
} from "@/types/ticket";

interface TicketListProps {
  tickets: Ticket[];
  totalCount: number;
  statusFilter: TicketStatusFilter;
  onStatusFilterChange: (filter: TicketStatusFilter) => void;
  onUpdateStatus: (ticketId: string, nextStatus: TicketStatus) => void;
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

function formatCreatedAt(isoDate: string): string {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(isoDate));
}

export function TicketList({
  tickets,
  totalCount,
  statusFilter,
  onStatusFilterChange,
  onUpdateStatus,
}: TicketListProps) {
  return (
    <section className="rounded-lg border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-semibold">Tickets</h2>
          <p className="text-xs text-zinc-600 dark:text-zinc-400">
            Showing {tickets.length} of {totalCount} ticket
            {totalCount === 1 ? "" : "s"}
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
        {totalCount === 0 ? (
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
            {tickets.map((ticket) => (
              <li
                key={ticket.id}
                className="rounded-md border border-zinc-200 bg-zinc-50 p-4 dark:border-zinc-800 dark:bg-zinc-950"
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-zinc-500 dark:text-zinc-400">
                        {ticket.id}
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
                    </div>

                    <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-100">
                      {ticket.title}
                    </h3>
                    <p className="whitespace-pre-wrap text-sm text-zinc-600 dark:text-zinc-400">
                      {ticket.description}
                    </p>
                    <p className="pt-1 text-xs text-zinc-500 dark:text-zinc-400">
                      Created {formatCreatedAt(ticket.createdAt)}
                    </p>
                  </div>

                  <div className="shrink-0">
                    <label
                      htmlFor={`status-${ticket.id}`}
                      className="block text-xs font-medium text-zinc-600 dark:text-zinc-400"
                    >
                      Status
                    </label>
                    <select
                      id={`status-${ticket.id}`}
                      value={ticket.status}
                      onChange={(event) =>
                        onUpdateStatus(
                          ticket.id,
                          event.target.value as TicketStatus
                        )
                      }
                      className="mt-1 rounded-md border border-zinc-300 bg-white px-2.5 py-1.5 text-xs text-zinc-900 outline-none focus:border-zinc-500 focus:ring-2 focus:ring-zinc-200 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100 dark:focus:border-zinc-500 dark:focus:ring-zinc-800"
                    >
                      {STATUS_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

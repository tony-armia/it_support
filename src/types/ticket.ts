export type TicketPriority = "low" | "medium" | "high" | "critical";

export type TicketStatus = "open" | "in_progress" | "resolved";

export type TicketStatusFilter = "all" | TicketStatus;

export interface Ticket {
  id: string;
  title: string;
  description: string;
  priority: TicketPriority;
  status: TicketStatus;
  createdAt: string;
}

export interface CreateTicketInput {
  title: string;
  description: string;
  priority: TicketPriority;
}

export const PRIORITY_OPTIONS: readonly {
  value: TicketPriority;
  label: string;
}[] = [
  { value: "low", label: "Low" },
  { value: "medium", label: "Medium" },
  { value: "high", label: "High" },
  { value: "critical", label: "Critical" },
];

export const STATUS_OPTIONS: readonly {
  value: TicketStatus;
  label: string;
}[] = [
  { value: "open", label: "Open" },
  { value: "in_progress", label: "In Progress" },
  { value: "resolved", label: "Resolved" },
];

export const STATUS_FILTER_OPTIONS: readonly {
  value: TicketStatusFilter;
  label: string;
}[] = [{ value: "all", label: "All" }, ...STATUS_OPTIONS];

export const PRIORITY_LABELS: Record<TicketPriority, string> = {
  low: "Low",
  medium: "Medium",
  high: "High",
  critical: "Critical",
};

export const STATUS_LABELS: Record<TicketStatus, string> = {
  open: "Open",
  in_progress: "In Progress",
  resolved: "Resolved",
};

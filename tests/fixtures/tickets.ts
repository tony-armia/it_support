import type { UserProfile } from "@/types/auth";
import type { DashboardStats, Ticket, TicketComment } from "@/types/ticket";

export const EMPLOYEE_PROFILE: UserProfile = {
  id: "11111111-1111-4111-8111-111111111111",
  fullName: "Alex Rivera",
  email: "employee@example.test",
  role: "employee",
};

export const OTHER_EMPLOYEE_PROFILE: UserProfile = {
  id: "22222222-2222-4222-8222-222222222222",
  fullName: "Sam Taylor",
  email: "employee2@example.test",
  role: "employee",
};

export const ADMIN_PROFILE: UserProfile = {
  id: "33333333-3333-4333-8333-333333333333",
  fullName: "Jordan Patel",
  email: "admin@example.test",
  role: "admin",
};

export const SAMPLE_TICKET_ID = "44444444-4444-4444-8444-444444444444";
export const SAMPLE_TICKET_2_ID = "55555555-5555-4555-8555-555555555555";
export const SAMPLE_COMMENT_ID = "66666666-6666-4666-8666-666666666666";

export const SAMPLE_TICKET: Ticket = {
  id: SAMPLE_TICKET_ID,
  title: "VPN disconnects on Wi-Fi switch",
  description: "Drops every 15 minutes on office laptop.",
  priority: "high",
  status: "open",
  createdBy: EMPLOYEE_PROFILE.id,
  createdByName: EMPLOYEE_PROFILE.fullName,
  assignedTo: null,
  assignedToName: null,
  createdAt: "2026-12-22T08:00:00.000Z",
  updatedAt: "2026-12-22T08:00:00.000Z",
};

export const SAMPLE_ASSIGNED_TICKET: Ticket = {
  id: SAMPLE_TICKET_2_ID,
  title: "Laptop battery drains rapidly",
  description: "Battery health dropped below 60%.",
  priority: "medium",
  status: "in_progress",
  createdBy: OTHER_EMPLOYEE_PROFILE.id,
  createdByName: OTHER_EMPLOYEE_PROFILE.fullName,
  assignedTo: ADMIN_PROFILE.id,
  assignedToName: ADMIN_PROFILE.fullName,
  createdAt: "2026-12-21T09:00:00.000Z",
  updatedAt: "2026-12-22T09:30:00.000Z",
};

export const SAMPLE_COMMENT: TicketComment = {
  id: SAMPLE_COMMENT_ID,
  ticketId: SAMPLE_TICKET_ID,
  authorId: ADMIN_PROFILE.id,
  authorName: ADMIN_PROFILE.fullName,
  authorRole: "admin",
  body: "Investigating VPN gateway logs.",
  createdAt: "2026-12-22T08:30:00.000Z",
  updatedAt: "2026-12-22T08:30:00.000Z",
};

export const SAMPLE_STATS: DashboardStats = {
  total: 2,
  open: 1,
  inProgress: 1,
  resolved: 0,
};

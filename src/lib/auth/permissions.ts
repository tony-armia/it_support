import type { UserProfile, UserRole } from "../../types/auth";

export function isAdminRole(role: UserRole | null | undefined): boolean {
  return role === "admin";
}

export function canManageTickets(profile: Pick<UserProfile, "role">): boolean {
  return isAdminRole(profile.role);
}

export function canDeleteTickets(profile: Pick<UserProfile, "role">): boolean {
  return isAdminRole(profile.role);
}

export function canViewAllTickets(profile: Pick<UserProfile, "role">): boolean {
  return isAdminRole(profile.role);
}

export function canAccessTicket(
  profile: Pick<UserProfile, "id" | "role">,
  ticket: { createdBy: string }
): boolean {
  return isAdminRole(profile.role) || ticket.createdBy === profile.id;
}

export function canPromoteRole(): false {
  // Role promotion is never permitted through client or standard API flows.
  return false;
}

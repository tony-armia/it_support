import { describe, expect, it } from "vitest";
import {
  canAccessTicket,
  canDeleteTickets,
  canManageTickets,
  canPromoteRole,
  canViewAllTickets,
  isAdminRole,
} from "@/lib/auth/permissions";
import {
  ADMIN_PROFILE,
  EMPLOYEE_PROFILE,
  OTHER_EMPLOYEE_PROFILE,
} from "../fixtures/tickets";

describe("permission helpers", () => {
  it("recognizes only admin role as privileged", () => {
    expect(isAdminRole("admin")).toBe(true);
    expect(isAdminRole("employee")).toBe(false);
    expect(isAdminRole(null)).toBe(false);
    expect(isAdminRole(undefined)).toBe(false);
  });

  it("restricts management, deletion, and global ticket visibility to admins", () => {
    expect(canManageTickets(ADMIN_PROFILE)).toBe(true);
    expect(canDeleteTickets(ADMIN_PROFILE)).toBe(true);
    expect(canViewAllTickets(ADMIN_PROFILE)).toBe(true);

    expect(canManageTickets(EMPLOYEE_PROFILE)).toBe(false);
    expect(canDeleteTickets(EMPLOYEE_PROFILE)).toBe(false);
    expect(canViewAllTickets(EMPLOYEE_PROFILE)).toBe(false);
  });

  it("allows employees to access only their own tickets and admins to access all", () => {
    const ownTicket = { createdBy: EMPLOYEE_PROFILE.id };
    const otherTicket = { createdBy: OTHER_EMPLOYEE_PROFILE.id };

    expect(canAccessTicket(EMPLOYEE_PROFILE, ownTicket)).toBe(true);
    expect(canAccessTicket(EMPLOYEE_PROFILE, otherTicket)).toBe(false);
    expect(canAccessTicket(ADMIN_PROFILE, ownTicket)).toBe(true);
    expect(canAccessTicket(ADMIN_PROFILE, otherTicket)).toBe(true);
  });

  it("never permits role self-promotion through application flows", () => {
    expect(canPromoteRole()).toBe(false);
  });
});

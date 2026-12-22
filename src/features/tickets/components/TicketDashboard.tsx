"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  ClientApiError,
  createTicketRequest,
  deleteTicketRequest,
  fetchAssignableAdmins,
  fetchDashboard,
  fetchTickets,
  updateTicketRequest,
} from "@/features/tickets/api/ticketsApi";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { UserProfile } from "@/types/auth";
import type {
  CreateTicketInput,
  DashboardStats,
  Ticket,
  TicketStatusFilter,
  UpdateTicketInput,
} from "@/types/ticket";
import { TicketForm } from "./TicketForm";
import { TicketList } from "./TicketList";
import { TicketStats } from "./TicketStats";

interface TicketDashboardProps {
  mode: "employee" | "admin";
  initialProfile: UserProfile;
}

const EMPTY_STATS: DashboardStats = {
  total: 0,
  open: 0,
  inProgress: 0,
  resolved: 0,
};

export function TicketDashboard({
  mode,
  initialProfile,
}: TicketDashboardProps) {
  const router = useRouter();
  const isAdminView = mode === "admin" && initialProfile.role === "admin";

  const [profile, setProfile] = useState<UserProfile>(initialProfile);
  const [stats, setStats] = useState<DashboardStats>(EMPTY_STATS);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [admins, setAdmins] = useState<UserProfile[]>([]);
  const [statusFilter, setStatusFilter] = useState<TicketStatusFilter>("all");

  const [isLoadingDashboard, setIsLoadingDashboard] = useState(true);
  const [isLoadingTickets, setIsLoadingTickets] = useState(true);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [ticketsError, setTicketsError] = useState<string | null>(null);
  const [updatingTicketId, setUpdatingTicketId] = useState<string | null>(null);
  const [deletingTicketId, setDeletingTicketId] = useState<string | null>(null);
  const [adminsError, setAdminsError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  const redirectToLogin = useCallback(() => {
    const target = mode === "admin" ? "/admin" : "/dashboard";
    router.replace(
      `/login?error=session_expired&next=${encodeURIComponent(target)}`
    );
    router.refresh();
  }, [mode, router]);

  const loadDashboardData = useCallback(async () => {
    setIsLoadingDashboard(true);
    setDashboardError(null);
    try {
      const data = await fetchDashboard();
      setStats(data.stats);
      setProfile(data.user);
    } catch (error) {
      if (error instanceof ClientApiError && error.status === 401) {
        redirectToLogin();
        return;
      }
      setDashboardError(
        error instanceof ClientApiError
          ? error.message
          : "Failed to load dashboard statistics."
      );
    } finally {
      setIsLoadingDashboard(false);
    }
  }, [redirectToLogin]);

  const loadTicketsData = useCallback(
    async (filter: TicketStatusFilter) => {
      setIsLoadingTickets(true);
      setTicketsError(null);
      try {
        const data = await fetchTickets(filter);
        setTickets(data.tickets);
      } catch (error) {
        if (error instanceof ClientApiError && error.status === 401) {
          redirectToLogin();
          return;
        }
        setTicketsError(
          error instanceof ClientApiError
            ? error.message
            : "Failed to load tickets."
        );
      } finally {
        setIsLoadingTickets(false);
      }
    },
    [redirectToLogin]
  );

  useEffect(() => {
    let cancelled = false;
    fetchDashboard()
      .then((data) => {
        if (cancelled) return;
        setStats(data.stats);
        setProfile(data.user);
        setDashboardError(null);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ClientApiError && error.status === 401) {
          redirectToLogin();
          return;
        }
        setDashboardError(
          error instanceof ClientApiError
            ? error.message
            : "Failed to load dashboard statistics."
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoadingDashboard(false);
      });

    return () => {
      cancelled = true;
    };
  }, [redirectToLogin]);

  useEffect(() => {
    let cancelled = false;
    fetchTickets(statusFilter)
      .then((data) => {
        if (cancelled) return;
        setTickets(data.tickets);
        setTicketsError(null);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ClientApiError && error.status === 401) {
          redirectToLogin();
          return;
        }
        setTicketsError(
          error instanceof ClientApiError
            ? error.message
            : "Failed to load tickets."
        );
      })
      .finally(() => {
        if (!cancelled) setIsLoadingTickets(false);
      });

    return () => {
      cancelled = true;
    };
  }, [statusFilter, redirectToLogin]);

  useEffect(() => {
    if (!isAdminView) return;
    let cancelled = false;
    fetchAssignableAdmins()
      .then((data) => {
        if (!cancelled) {
          setAdmins(data.admins);
          setAdminsError(null);
        }
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        if (error instanceof ClientApiError && error.status === 401) {
          redirectToLogin();
          return;
        }
        setAdminsError(
          error instanceof ClientApiError
            ? error.message
            : "Failed to load assignable administrators."
        );
      });
    return () => {
      cancelled = true;
    };
  }, [isAdminView, redirectToLogin]);

  function handleFilterChange(nextFilter: TicketStatusFilter) {
    setIsLoadingTickets(true);
    setTicketsError(null);
    setActionError(null);
    setActionSuccess(null);
    setStatusFilter(nextFilter);
  }

  async function handleSignOut() {
    setActionError(null);
    setActionSuccess(null);
    try {
      const supabase = createSupabaseBrowserClient();
      const { error } = await supabase.auth.signOut();
      if (error) {
        setActionError(error.message);
        return;
      }
      router.replace("/login");
      router.refresh();
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Failed to sign out."
      );
    }
  }

  async function handleCreateTicket(input: CreateTicketInput) {
    setActionError(null);
    setActionSuccess(null);
    await createTicketRequest(input);
    await Promise.all([loadDashboardData(), loadTicketsData(statusFilter)]);
  }

  async function handleUpdateTicket(ticketId: string, input: UpdateTicketInput) {
    setActionError(null);
    setActionSuccess(null);
    setUpdatingTicketId(ticketId);
    try {
      await updateTicketRequest(ticketId, input);
      await Promise.all([loadDashboardData(), loadTicketsData(statusFilter)]);
      setActionSuccess("Ticket updated successfully.");
    } catch (error) {
      if (error instanceof ClientApiError && error.status === 401) {
        redirectToLogin();
        return;
      }
      setActionError(
        error instanceof ClientApiError
          ? error.message
          : "Failed to update ticket."
      );
    } finally {
      setUpdatingTicketId(null);
    }
  }

  async function handleDeleteTicket(ticketId: string) {
    setActionError(null);
    setActionSuccess(null);
    setDeletingTicketId(ticketId);
    try {
      await deleteTicketRequest(ticketId);
      await Promise.all([loadDashboardData(), loadTicketsData(statusFilter)]);
      setActionSuccess("Ticket deleted successfully.");
    } catch (error) {
      if (error instanceof ClientApiError && error.status === 401) {
        redirectToLogin();
        return;
      }
      setActionError(
        error instanceof ClientApiError
          ? error.message
          : "Failed to delete ticket."
      );
    } finally {
      setDeletingTicketId(null);
    }
  }

  const scopeLabel =
    profile.role === "admin" ? "All tickets" : "Your tickets";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-lg border border-zinc-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-medium text-zinc-900 dark:text-zinc-100">
            {profile.fullName}
          </span>
          <span className="text-zinc-500 dark:text-zinc-400">
            {profile.email}
          </span>
          <span className="rounded border border-zinc-300 px-2 py-0.5 text-xs font-medium capitalize text-zinc-700 dark:border-zinc-700 dark:text-zinc-300">
            {profile.role}
          </span>
        </div>
        <div className="flex items-center gap-3">
          {profile.role === "admin" && mode === "employee" && (
            <Link
              href="/admin"
              className="text-xs font-medium text-zinc-700 underline hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100"
            >
              Open Admin Console
            </Link>
          )}
          {mode === "admin" && (
            <Link
              href="/dashboard"
              className="text-xs font-medium text-zinc-700 underline hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-zinc-100"
            >
              Standard View
            </Link>
          )}
          <button
            type="button"
            onClick={() => void handleSignOut()}
            className="rounded-md border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-800 hover:bg-zinc-100 dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            Sign out
          </button>
        </div>
      </div>

      {dashboardError && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
        >
          <span>{dashboardError}</span>
          <button
            type="button"
            onClick={() => void loadDashboardData()}
            className="text-xs font-medium underline"
          >
            Retry
          </button>
        </div>
      )}

      {adminsError && (
        <div
          role="alert"
          className="rounded-md border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
        >
          Assignee list unavailable: {adminsError}
        </div>
      )}

      {actionError && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
        >
          {actionError}
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/60 dark:text-emerald-300"
        >
          {actionSuccess}
        </div>
      )}

      <TicketStats
        stats={stats}
        scopeLabel={scopeLabel}
        isLoading={isLoadingDashboard}
      />

      <div className="grid gap-6 lg:grid-cols-[360px_1fr] lg:items-start">
        <TicketForm onCreateTicket={handleCreateTicket} />
        <TicketList
          tickets={tickets}
          totalCount={stats.total}
          isTotalLoading={isLoadingDashboard}
          statusFilter={statusFilter}
          isAdmin={isAdminView}
          admins={admins}
          isLoading={isLoadingTickets}
          errorMessage={ticketsError}
          updatingTicketId={updatingTicketId}
          deletingTicketId={deletingTicketId}
          onRetry={() => void loadTicketsData(statusFilter)}
          onStatusFilterChange={handleFilterChange}
          onUpdateTicket={handleUpdateTicket}
          onDeleteTicket={handleDeleteTicket}
        />
      </div>
    </div>
  );
}

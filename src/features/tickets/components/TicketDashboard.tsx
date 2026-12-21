"use client";

import { useCallback, useEffect, useState } from "react";
import type { AuthChangeEvent, Session } from "@supabase/supabase-js";
import { AuthPanel } from "@/features/auth/components/AuthPanel";
import {
  ClientApiError,
  createTicketRequest,
  fetchDashboard,
  fetchTickets,
  updateTicketStatusRequest,
} from "@/features/tickets/api/ticketsApi";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { UserProfile } from "@/types/auth";
import type {
  CreateTicketInput,
  DashboardStats,
  Ticket,
  TicketStatus,
  TicketStatusFilter,
} from "@/types/ticket";
import { TicketForm } from "./TicketForm";
import { TicketList } from "./TicketList";
import { TicketStats } from "./TicketStats";

const EMPTY_STATS: DashboardStats = {
  total: 0,
  open: 0,
  inProgress: 0,
  resolved: 0,
};

export function TicketDashboard() {
  const [authReady, setAuthReady] = useState(false);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [authConfigError, setAuthConfigError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<DashboardStats>(EMPTY_STATS);
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [statusFilter, setStatusFilter] = useState<TicketStatusFilter>("all");

  const [isLoadingDashboard, setIsLoadingDashboard] = useState(false);
  const [isLoadingTickets, setIsLoadingTickets] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);
  const [ticketsError, setTicketsError] = useState<string | null>(null);
  const [updatingTicketId, setUpdatingTicketId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadDashboardData = useCallback(async () => {
    setIsLoadingDashboard(true);
    setDashboardError(null);
    try {
      const data = await fetchDashboard();
      setStats(data.stats);
      setProfile(data.user);
    } catch (error) {
      if (error instanceof ClientApiError && error.status === 401) {
        setIsAuthenticated(false);
        setProfile(null);
        setStats(EMPTY_STATS);
        setTickets([]);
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
  }, []);

  const loadTicketsData = useCallback(async (filter: TicketStatusFilter) => {
    setIsLoadingTickets(true);
    setTicketsError(null);
    try {
      const data = await fetchTickets(filter);
      setTickets(data.tickets);
    } catch (error) {
      if (error instanceof ClientApiError && error.status === 401) {
        setIsAuthenticated(false);
        setProfile(null);
        setStats(EMPTY_STATS);
        setTickets([]);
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
  }, []);

  useEffect(() => {
    let isMounted = true;
    let unsubscribe: (() => void) | undefined;

    async function initAuth() {
      try {
        const supabase = createSupabaseBrowserClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!isMounted) return;
        setIsAuthenticated(Boolean(user));
        setAuthReady(true);

        const { data } = supabase.auth.onAuthStateChange(
          (_event: AuthChangeEvent, session: Session | null) => {
            if (!isMounted) return;
            setIsAuthenticated(Boolean(session?.user));
            if (!session?.user) {
              setProfile(null);
              setStats(EMPTY_STATS);
              setTickets([]);
              setDashboardError(null);
              setTicketsError(null);
              setActionError(null);
            }
          }
        );

        unsubscribe = () => data.subscription.unsubscribe();
      } catch (error) {
        if (!isMounted) return;
        setAuthConfigError(
          error instanceof Error
            ? error.message
            : "Supabase environment variables are not configured."
        );
        setAuthReady(true);
      }
    }

    void initAuth();

    return () => {
      isMounted = false;
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    if (!authReady || !isAuthenticated) {
      return;
    }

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
          setIsAuthenticated(false);
          setProfile(null);
          setStats(EMPTY_STATS);
          setTickets([]);
          return;
        }
        setDashboardError(
          error instanceof ClientApiError
            ? error.message
            : "Failed to load dashboard statistics."
        );
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingDashboard(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, isAuthenticated]);

  useEffect(() => {
    if (!authReady || !isAuthenticated) {
      return;
    }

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
          setIsAuthenticated(false);
          setProfile(null);
          setStats(EMPTY_STATS);
          setTickets([]);
          return;
        }
        setTicketsError(
          error instanceof ClientApiError
            ? error.message
            : "Failed to load tickets."
        );
      })
      .finally(() => {
        if (!cancelled) {
          setIsLoadingTickets(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [authReady, isAuthenticated, statusFilter]);

  function handleFilterChange(nextFilter: TicketStatusFilter) {
    setIsLoadingTickets(true);
    setTicketsError(null);
    setStatusFilter(nextFilter);
  }

  async function handleSignOut() {
    setActionError(null);
    const supabase = createSupabaseBrowserClient();
    await supabase.auth.signOut();
    setIsAuthenticated(false);
    setProfile(null);
    setStats(EMPTY_STATS);
    setTickets([]);
    setStatusFilter("all");
  }

  async function handleCreateTicket(input: CreateTicketInput) {
    setActionError(null);
    await createTicketRequest(input);
    await Promise.all([loadDashboardData(), loadTicketsData(statusFilter)]);
  }

  async function handleUpdateStatus(
    ticketId: string,
    nextStatus: TicketStatus
  ) {
    setActionError(null);
    setUpdatingTicketId(ticketId);
    try {
      await updateTicketStatusRequest(ticketId, nextStatus);
      await Promise.all([loadDashboardData(), loadTicketsData(statusFilter)]);
    } catch (error) {
      setActionError(
        error instanceof ClientApiError
          ? error.message
          : "Failed to update ticket status."
      );
    } finally {
      setUpdatingTicketId(null);
    }
  }

  if (!authReady) {
    return (
      <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-10 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
        Checking session...
      </div>
    );
  }

  if (authConfigError) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
      >
        <p className="font-semibold">Supabase Configuration Required</p>
        <p className="mt-1">{authConfigError}</p>
        <p className="mt-2 text-xs">
          Copy <code>.env.example</code> to <code>.env.local</code>, add your
          project URL and anon key, then restart the dev server.
        </p>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <AuthPanel
        onSignedIn={() => {
          setIsLoadingDashboard(true);
          setIsLoadingTickets(true);
          setIsAuthenticated(true);
        }}
      />
    );
  }

  const isAdmin = profile?.role === "admin";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 rounded-lg border border-zinc-200 bg-white px-4 py-3 sm:flex-row sm:items-center sm:justify-between dark:border-zinc-800 dark:bg-zinc-900">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="font-medium text-zinc-900 dark:text-zinc-100">
            {profile?.fullName ?? "Loading profile..."}
          </span>
          {profile && (
            <>
              <span className="text-zinc-500 dark:text-zinc-400">
                {profile.email}
              </span>
              <span className="rounded border border-zinc-300 px-2 py-0.5 text-xs font-medium capitalize text-zinc-700 dark:border-zinc-700 dark:text-zinc-300">
                {profile.role}
              </span>
            </>
          )}
        </div>
        <button
          type="button"
          onClick={() => void handleSignOut()}
          className="self-start rounded-md border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-800 hover:bg-zinc-100 sm:self-auto dark:border-zinc-700 dark:text-zinc-200 dark:hover:bg-zinc-800"
        >
          Sign out
        </button>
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

      {actionError && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/60 dark:text-red-300"
        >
          {actionError}
        </div>
      )}

      <TicketStats
        stats={stats}
        scopeLabel={isAdmin ? "All tickets" : "Your tickets"}
        isLoading={isLoadingDashboard}
      />

      <div className="grid gap-6 lg:grid-cols-[360px_1fr] lg:items-start">
        <TicketForm onCreateTicket={handleCreateTicket} />
        <TicketList
          tickets={tickets}
          totalCount={stats.total}
          statusFilter={statusFilter}
          isAdmin={isAdmin}
          isLoading={isLoadingTickets}
          errorMessage={ticketsError}
          updatingTicketId={updatingTicketId}
          onRetry={() => void loadTicketsData(statusFilter)}
          onStatusFilterChange={handleFilterChange}
          onUpdateStatus={handleUpdateStatus}
        />
      </div>
    </div>
  );
}

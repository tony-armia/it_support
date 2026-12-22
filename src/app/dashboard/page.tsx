import { redirect } from "next/navigation";
import { Suspense } from "react";
import { TicketDashboard } from "@/features/tickets/components/TicketDashboard";
import { getServerPageSession } from "@/lib/auth/session";

async function DashboardContent() {
  const session = await getServerPageSession();
  if (!session) {
    redirect("/login?next=/dashboard");
  }

  if (!session.profile) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-amber-300 bg-amber-50 p-5 text-sm text-amber-900 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-200"
      >
        <p className="font-semibold">Profile setup incomplete</p>
        <p className="mt-1">
          Your authentication account exists, but no matching row was found in{" "}
          <code>public.profiles</code>. Ensure the Phase 5 migration trigger is
          applied or contact an administrator.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <section className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          {session.profile.role === "admin"
            ? "Dashboard (All Tickets)"
            : "Employee Dashboard"}
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          {session.profile.role === "admin"
            ? "View all support tickets. Open the Admin Console to assign, change priority/status, or delete tickets."
            : "Create IT support tickets, view your requests, and add comments."}
        </p>
      </section>

      <TicketDashboard mode="employee" initialProfile={session.profile} />
    </div>
  );
}

export default function DashboardPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-10 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
          Loading dashboard...
        </div>
      }
    >
      <DashboardContent />
    </Suspense>
  );
}

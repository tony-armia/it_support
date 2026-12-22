import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { TicketDashboard } from "@/features/tickets/components/TicketDashboard";
import { getServerPageSession } from "@/lib/auth/session";

async function AdminContent() {
  const session = await getServerPageSession();
  if (!session) {
    redirect("/login?next=/admin");
  }

  if (!session.profile || session.profile.role !== "admin") {
    return (
      <section
        role="alert"
        className="mx-auto max-w-lg space-y-4 rounded-lg border border-red-200 bg-red-50 p-6 text-red-900 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
      >
        <div className="space-y-1">
          <h1 className="text-lg font-semibold">Unauthorized Access (403)</h1>
          <p className="text-sm">
            This page is restricted to administrators. Your current account does
            not have the <code>admin</code> role.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="inline-block rounded-md border border-red-300 px-3 py-1.5 text-xs font-medium hover:bg-red-100 dark:border-red-800 dark:hover:bg-red-900/50"
        >
          Return to Dashboard
        </Link>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <section className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">
          Administrator Console
        </h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Review all tickets, assign administrators, update priority or status,
          respond with comments, and delete tickets.
        </p>
      </section>

      <TicketDashboard mode="admin" initialProfile={session.profile} />
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="rounded-lg border border-dashed border-zinc-300 bg-white px-6 py-10 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
          Verifying administrator access...
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}

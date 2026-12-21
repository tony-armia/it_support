import { TicketDashboard } from "@/features/tickets/components/TicketDashboard";

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <section className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Create, filter, and update IT support tickets. All data is kept in
          memory for Phase 2 and resets when you refresh the page.
        </p>
      </section>

      <TicketDashboard />
    </div>
  );
}

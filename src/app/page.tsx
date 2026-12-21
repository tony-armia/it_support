import { TicketDashboard } from "@/features/tickets/components/TicketDashboard";

export default function DashboardPage() {
  return (
    <div className="space-y-6">
      <section className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          Create, filter, comment on, and manage IT support tickets persisted in
          PostgreSQL via protected Next.js API routes.
        </p>
      </section>

      <TicketDashboard />
    </div>
  );
}

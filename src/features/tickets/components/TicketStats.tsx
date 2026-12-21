import type { DashboardStats } from "@/types/ticket";

interface TicketStatsProps {
  stats: DashboardStats;
  scopeLabel: string;
  isLoading: boolean;
}

export function TicketStats({
  stats,
  scopeLabel,
  isLoading,
}: TicketStatsProps) {
  const cards = [
    { label: "Total Tickets", value: stats.total, note: scopeLabel },
    { label: "Open", value: stats.open, note: "Awaiting action" },
    {
      label: "In Progress",
      value: stats.inProgress,
      note: "Being worked on",
    },
    { label: "Resolved", value: stats.resolved, note: "Completed" },
  ];

  return (
    <section
      aria-label="Ticket summary statistics"
      className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4"
    >
      {cards.map((card) => (
        <div
          key={card.label}
          className="rounded-lg border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <p className="text-xs font-medium uppercase tracking-wide text-zinc-500 dark:text-zinc-400">
            {card.label}
          </p>
          <p className="mt-2 text-2xl font-semibold tabular-nums">
            {isLoading ? "—" : card.value}
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {card.note}
          </p>
        </div>
      ))}
    </section>
  );
}

import type { Ticket } from "@/types/ticket";

interface TicketStatsProps {
  tickets: Ticket[];
}

export function TicketStats({ tickets }: TicketStatsProps) {
  const totalCount = tickets.length;
  const openCount = tickets.filter((t) => t.status === "open").length;
  const inProgressCount = tickets.filter(
    (t) => t.status === "in_progress"
  ).length;
  const resolvedCount = tickets.filter((t) => t.status === "resolved").length;

  const cards = [
    { label: "Total Tickets", value: totalCount, note: "In current session" },
    { label: "Open", value: openCount, note: "Awaiting action" },
    { label: "In Progress", value: inProgressCount, note: "Being worked on" },
    { label: "Resolved", value: resolvedCount, note: "Completed" },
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
            {card.value}
          </p>
          <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400">
            {card.note}
          </p>
        </div>
      ))}
    </section>
  );
}

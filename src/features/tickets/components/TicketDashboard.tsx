"use client";

import { useState } from "react";
import type {
  CreateTicketInput,
  Ticket,
  TicketStatus,
  TicketStatusFilter,
} from "@/types/ticket";
import { TicketForm } from "./TicketForm";
import { TicketList } from "./TicketList";
import { TicketStats } from "./TicketStats";

export function TicketDashboard() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [statusFilter, setStatusFilter] = useState<TicketStatusFilter>("all");

  const filteredTickets =
    statusFilter === "all"
      ? tickets
      : tickets.filter((ticket) => ticket.status === statusFilter);

  function handleCreateTicket(input: CreateTicketInput) {
    setTickets((prev) => {
      const nextTicket: Ticket = {
        id: `TKT-${1001 + prev.length}`,
        title: input.title,
        description: input.description,
        priority: input.priority,
        status: "open",
        createdAt: new Date().toISOString(),
      };

      return [nextTicket, ...prev];
    });
  }

  function handleUpdateStatus(ticketId: string, nextStatus: TicketStatus) {
    setTickets((prev) =>
      prev.map((ticket) =>
        ticket.id === ticketId ? { ...ticket, status: nextStatus } : ticket
      )
    );
  }

  return (
    <div className="space-y-8">
      <TicketStats tickets={tickets} />

      <div className="grid gap-6 lg:grid-cols-[360px_1fr] lg:items-start">
        <TicketForm onCreateTicket={handleCreateTicket} />
        <TicketList
          tickets={filteredTickets}
          totalCount={tickets.length}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          onUpdateStatus={handleUpdateStatus}
        />
      </div>
    </div>
  );
}

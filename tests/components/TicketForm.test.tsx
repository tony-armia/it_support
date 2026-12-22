import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ClientApiError } from "@/features/tickets/api/ticketsApi";
import { TicketForm } from "@/features/tickets/components/TicketForm";

describe("TicketForm", () => {
  it("shows inline errors for blank or whitespace-only inputs without submitting", async () => {
    const user = userEvent.setup();
    const onCreateTicket = vi.fn().mockResolvedValue(undefined);

    render(<TicketForm onCreateTicket={onCreateTicket} />);

    await user.type(screen.getByLabelText(/title/i), "   ");
    await user.type(screen.getByLabelText(/description/i), "   ");
    await user.click(screen.getByRole("button", { name: /submit ticket/i }));

    expect(screen.getByText("Title is required.")).toBeInTheDocument();
    expect(screen.getByText("Description is required.")).toBeInTheDocument();
    expect(onCreateTicket).not.toHaveBeenCalled();
  });

  it("submits trimmed values, resets fields, and shows success feedback", async () => {
    const user = userEvent.setup();
    const onCreateTicket = vi.fn().mockResolvedValue(undefined);

    render(<TicketForm onCreateTicket={onCreateTicket} />);

    await user.type(screen.getByLabelText(/title/i), "  Printer offline  ");
    await user.type(
      screen.getByLabelText(/description/i),
      "  Floor 2 printer unreachable  "
    );
    await user.selectOptions(screen.getByLabelText(/priority/i), "high");
    await user.click(screen.getByRole("button", { name: /submit ticket/i }));

    expect(onCreateTicket).toHaveBeenCalledWith({
      title: "Printer offline",
      description: "Floor 2 printer unreachable",
      priority: "high",
    });
    expect(
      await screen.findByText("Ticket created successfully.")
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/title/i)).toHaveValue("");
    expect(screen.getByLabelText(/description/i)).toHaveValue("");
    expect(screen.getByLabelText(/priority/i)).toHaveValue("medium");
  });

  it("preserves user input and displays server/network error when submission fails", async () => {
    const user = userEvent.setup();
    const onCreateTicket = vi
      .fn()
      .mockRejectedValue(
        new ClientApiError(500, "DATABASE_ERROR", "Database temporarily unavailable.")
      );

    render(<TicketForm onCreateTicket={onCreateTicket} />);

    await user.type(screen.getByLabelText(/title/i), "VPN error");
    await user.type(screen.getByLabelText(/description/i), "Timeout on connect");
    await user.click(screen.getByRole("button", { name: /submit ticket/i }));

    expect(
      await screen.findByText("Database temporarily unavailable.")
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/title/i)).toHaveValue("VPN error");
    expect(screen.getByLabelText(/description/i)).toHaveValue(
      "Timeout on connect"
    );
  });
});

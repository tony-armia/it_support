import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { TicketList } from "@/features/tickets/components/TicketList";
import {
  ADMIN_PROFILE,
  SAMPLE_COMMENT,
  SAMPLE_TICKET,
} from "../fixtures/tickets";

const mockFetchComments = vi.fn();
const mockCreateComment = vi.fn();

vi.mock("@/features/tickets/api/ticketsApi", async () => {
  const actual = await vi.importActual<
    typeof import("@/features/tickets/api/ticketsApi")
  >("@/features/tickets/api/ticketsApi");
  return {
    ...actual,
    fetchTicketComments: (...args: unknown[]) => mockFetchComments(...args),
    createTicketCommentRequest: (...args: unknown[]) =>
      mockCreateComment(...args),
  };
});

function renderList(overrides: Partial<Parameters<typeof TicketList>[0]> = {}) {
  return render(
    <TicketList
      tickets={[SAMPLE_TICKET]}
      totalCount={1}
      statusFilter="all"
      isAdmin={false}
      admins={[ADMIN_PROFILE]}
      isLoading={false}
      errorMessage={null}
      updatingTicketId={null}
      deletingTicketId={null}
      onRetry={vi.fn()}
      onStatusFilterChange={vi.fn()}
      onUpdateTicket={vi.fn().mockResolvedValue(undefined)}
      onDeleteTicket={vi.fn().mockResolvedValue(undefined)}
      {...overrides}
    />
  );
}

describe("TicketList", () => {
  beforeEach(() => {
    mockFetchComments.mockReset();
    mockCreateComment.mockReset();
  });

  it("renders loading, empty, filtered-empty, and retryable error states", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();
    const onFilterChange = vi.fn();

    const { rerender } = renderList({ isLoading: true, tickets: [] });
    expect(screen.getAllByText("Loading tickets...").length).toBeGreaterThan(0);

    rerender(
      <TicketList
        tickets={[]}
        totalCount={0}
        statusFilter="all"
        isAdmin={false}
        admins={[]}
        isLoading={false}
        errorMessage={null}
        updatingTicketId={null}
        deletingTicketId={null}
        onRetry={onRetry}
        onStatusFilterChange={onFilterChange}
        onUpdateTicket={vi.fn().mockResolvedValue(undefined)}
        onDeleteTicket={vi.fn().mockResolvedValue(undefined)}
      />
    );
    expect(screen.getByText("No tickets yet")).toBeInTheDocument();

    rerender(
      <TicketList
        tickets={[]}
        totalCount={2}
        statusFilter="resolved"
        isAdmin={false}
        admins={[]}
        isLoading={false}
        errorMessage={null}
        updatingTicketId={null}
        deletingTicketId={null}
        onRetry={onRetry}
        onStatusFilterChange={onFilterChange}
        onUpdateTicket={vi.fn().mockResolvedValue(undefined)}
        onDeleteTicket={vi.fn().mockResolvedValue(undefined)}
      />
    );
    await user.click(screen.getByRole("button", { name: /show all tickets/i }));
    expect(onFilterChange).toHaveBeenCalledWith("all");

    rerender(
      <TicketList
        tickets={[]}
        totalCount={0}
        statusFilter="all"
        isAdmin={false}
        admins={[]}
        isLoading={false}
        errorMessage="Network timeout"
        updatingTicketId={null}
        deletingTicketId={null}
        onRetry={onRetry}
        onStatusFilterChange={onFilterChange}
        onUpdateTicket={vi.fn().mockResolvedValue(undefined)}
        onDeleteTicket={vi.fn().mockResolvedValue(undefined)}
      />
    );
    await user.click(screen.getByRole("button", { name: /retry/i }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });

  it("hides admin mutation controls from employees", () => {
    renderList({ isAdmin: false });
    expect(screen.queryByRole("button", { name: /^delete$/i })).toBeNull();
    expect(screen.queryByLabelText(/^status$/i)).toBeNull();
    expect(screen.queryByLabelText(/^assigned to$/i)).toBeNull();
  });

  it("supports admin updates and inline delete confirmation", async () => {
    const user = userEvent.setup();
    const onUpdateTicket = vi.fn().mockResolvedValue(undefined);
    const onDeleteTicket = vi.fn().mockResolvedValue(undefined);

    renderList({ isAdmin: true, onUpdateTicket, onDeleteTicket });

    await user.selectOptions(screen.getByLabelText(/^status$/i), "resolved");
    expect(onUpdateTicket).toHaveBeenCalledWith(SAMPLE_TICKET.id, {
      status: "resolved",
    });

    await user.selectOptions(
      screen.getByLabelText(/^assigned to$/i),
      ADMIN_PROFILE.id
    );
    expect(onUpdateTicket).toHaveBeenCalledWith(SAMPLE_TICKET.id, {
      assignedTo: ADMIN_PROFILE.id,
    });

    await user.click(screen.getByRole("button", { name: /^delete$/i }));
    expect(onDeleteTicket).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onDeleteTicket).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: /^delete$/i }));
    await user.click(screen.getByRole("button", { name: /confirm delete/i }));
    expect(onDeleteTicket).toHaveBeenCalledWith(SAMPLE_TICKET.id);
  });

  it("loads comments, handles network errors, and posts new comments with success state", async () => {
    const user = userEvent.setup();
    mockFetchComments
      .mockRejectedValueOnce(new Error("Network down"))
      .mockResolvedValueOnce({ comments: [SAMPLE_COMMENT] });
    mockCreateComment.mockResolvedValueOnce({
      comment: {
        ...SAMPLE_COMMENT,
        id: "77777777-7777-4777-8777-777777777777",
        body: "Thanks for looking into it!",
      },
    });

    renderList();

    await user.click(screen.getByRole("button", { name: /^comments$/i }));
    expect(
      await screen.findByText("Failed to load comments.")
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /retry/i }));
    expect(
      await screen.findByText(SAMPLE_COMMENT.body)
    ).toBeInTheDocument();

    await user.type(
      screen.getByPlaceholderText(/write a comment/i),
      "Thanks for looking into it!"
    );
    await user.click(screen.getByRole("button", { name: /add comment/i }));

    expect(mockCreateComment).toHaveBeenCalledWith(SAMPLE_TICKET.id, {
      body: "Thanks for looking into it!",
    });
    expect(await screen.findByText("Comment added.")).toBeInTheDocument();
    expect(
      screen.getByText("Thanks for looking into it!")
    ).toBeInTheDocument();
  });
});

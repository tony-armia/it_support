import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AuthPanel } from "@/features/auth/components/AuthPanel";
import { RegisterForm } from "@/features/auth/components/RegisterForm";

const mockReplace = vi.fn();
const mockRefresh = vi.fn();
const mockSignInWithPassword = vi.fn();
const mockSignUp = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    replace: mockReplace,
    refresh: mockRefresh,
  }),
}));

vi.mock("@/lib/supabase/client", () => ({
  createSupabaseBrowserClient: () => ({
    auth: {
      signInWithPassword: (...args: unknown[]) => mockSignInWithPassword(...args),
      signUp: (...args: unknown[]) => mockSignUp(...args),
    },
  }),
}));

describe("AuthPanel", () => {
  beforeEach(() => {
    mockReplace.mockReset();
    mockRefresh.mockReset();
    mockSignInWithPassword.mockReset();
  });

  it("blocks open redirect targets after sign-in", async () => {
    const user = userEvent.setup();
    mockSignInWithPassword.mockResolvedValue({ error: null });

    render(<AuthPanel nextPath="https://evil.example/phish" />);

    await user.type(screen.getByLabelText(/email/i), "employee@example.test");
    await user.type(screen.getByLabelText(/password/i), "Password123!");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    expect(mockSignInWithPassword).toHaveBeenCalledWith({
      email: "employee@example.test",
      password: "Password123!",
    });
    expect(mockReplace).toHaveBeenCalledWith("/dashboard");
  });

  it("shows authentication errors clearly", async () => {
    const user = userEvent.setup();
    mockSignInWithPassword.mockResolvedValue({
      error: { message: "Invalid login credentials" },
    });

    render(<AuthPanel />);

    await user.type(screen.getByLabelText(/email/i), "employee@example.test");
    await user.type(screen.getByLabelText(/password/i), "wrongpass");
    await user.click(screen.getByRole("button", { name: /^sign in$/i }));

    expect(
      await screen.findByText("Invalid login credentials")
    ).toBeInTheDocument();
  });
});

describe("RegisterForm", () => {
  beforeEach(() => {
    mockSignUp.mockReset();
  });

  it("validates password length and match before calling signUp", async () => {
    const user = userEvent.setup();
    render(<RegisterForm />);

    await user.type(screen.getByLabelText(/full name/i), "Alex Rivera");
    await user.type(screen.getByLabelText(/email/i), "alex@example.test");
    await user.type(screen.getByLabelText(/^password$/i), "short");
    await user.type(screen.getByLabelText(/confirm password/i), "other");
    await user.click(
      screen.getByRole("button", { name: /create employee account/i })
    );

    expect(
      screen.getByText("Password must be at least 8 characters long.")
    ).toBeInTheDocument();
    expect(mockSignUp).not.toHaveBeenCalled();
  });

  it("never sends a role field during employee registration and shows verification notice", async () => {
    const user = userEvent.setup();
    mockSignUp.mockResolvedValue({ data: { session: null }, error: null });

    render(<RegisterForm />);

    await user.type(screen.getByLabelText(/full name/i), "Alex Rivera");
    await user.type(screen.getByLabelText(/email/i), "alex@example.test");
    await user.type(screen.getByLabelText(/^password$/i), "StrongPass123!");
    await user.type(
      screen.getByLabelText(/confirm password/i),
      "StrongPass123!"
    );
    await user.click(
      screen.getByRole("button", { name: /create employee account/i })
    );

    expect(mockSignUp).toHaveBeenCalledTimes(1);
    const callArg = mockSignUp.mock.calls[0][0];
    expect(callArg.options.data).toEqual({ full_name: "Alex Rivera" });
    expect("role" in callArg.options.data).toBe(false);
    expect(
      await screen.findByText(/check your inbox/i)
    ).toBeInTheDocument();
  });
});

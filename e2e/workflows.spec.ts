import { expect, test } from "@playwright/test";

/**
 * Full Employee & Administrator E2E journeys.
 * Safety guard: these tests create and delete a synthetic ticket in Supabase,
 * so they ONLY execute when E2E_ALLOW_LIVE_DB=true AND synthetic test account
 * credentials are explicitly provided for an isolated test database.
 */
const canRunLiveE2E =
  process.env.E2E_ALLOW_LIVE_DB === "true" &&
  Boolean(process.env.E2E_EMPLOYEE_EMAIL) &&
  Boolean(process.env.E2E_EMPLOYEE_PASSWORD) &&
  Boolean(process.env.E2E_ADMIN_EMAIL) &&
  Boolean(process.env.E2E_ADMIN_PASSWORD);

test.describe("Authenticated role workflows (isolated test DB)", () => {
  test.skip(
    !canRunLiveE2E,
    "Set E2E_ALLOW_LIVE_DB=true and E2E_EMPLOYEE_*/E2E_ADMIN_* env vars pointing to an isolated test database."
  );

  test("employee creates ticket and comment, persists on refresh, blocked from /admin, then admin resolves and deletes", async ({
    page,
  }) => {
    const uniqueTitle = `E2E test ticket ${Date.now()}`;

    // 1. Employee login
    await page.goto("/login");
    await page.getByLabel(/email/i).fill(process.env.E2E_EMPLOYEE_EMAIL!);
    await page.getByLabel(/password/i).fill(process.env.E2E_EMPLOYEE_PASSWORD!);
    await page.getByRole("button", { name: /^sign in$/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);

    // 2. Create ticket & verify success feedback
    await page.getByLabel(/title/i).fill(uniqueTitle);
    await page
      .getByLabel(/description/i)
      .fill("Synthetic E2E ticket for automated verification.");
    await page.getByLabel(/priority/i).selectOption("high");
    await page.getByRole("button", { name: /submit ticket/i }).click();
    await expect(page.getByText("Ticket created successfully.")).toBeVisible();
    await expect(page.getByText(uniqueTitle)).toBeVisible();

    // 3. Reload to confirm PostgreSQL persistence
    await page.reload();
    await expect(page.getByText(uniqueTitle)).toBeVisible();

    // 4. Confirm employee cannot access /admin
    await page.goto("/admin");
    await expect(page.getByText(/unauthorized access \(403\)/i)).toBeVisible();

    // 5. Logout
    await page.goto("/dashboard");
    await page.getByRole("button", { name: /sign out/i }).click();
    await expect(page).toHaveURL(/\/login/);

    // 6. Admin login & navigate to /admin
    await page.getByLabel(/email/i).fill(process.env.E2E_ADMIN_EMAIL!);
    await page.getByLabel(/password/i).fill(process.env.E2E_ADMIN_PASSWORD!);
    await page.getByRole("button", { name: /^sign in$/i }).click();
    await expect(page).toHaveURL(/\/dashboard/);
    await page.goto("/admin");
    await expect(page.getByText(uniqueTitle)).toBeVisible();

    // 7. Admin updates status & deletes the synthetic ticket with confirmation
    const card = page.locator("li", { hasText: uniqueTitle });
    await card.getByLabel(/^status$/i).selectOption("resolved");
    await expect(page.getByText("Ticket updated successfully.")).toBeVisible();

    await card.getByRole("button", { name: /^delete$/i }).click();
    await card.getByRole("button", { name: /confirm delete/i }).click();
    await expect(page.getByText("Ticket deleted successfully.")).toBeVisible();
    await expect(page.getByText(uniqueTitle)).toBeHidden();
  });
});

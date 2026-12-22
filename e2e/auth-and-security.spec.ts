import { expect, test } from "@playwright/test";

test.describe("Public pages, auth redirects, and security boundaries", () => {
  test("redirects unauthenticated visitors from protected pages to login", async ({
    page,
  }) => {
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard/);

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/login\?next=%2Fadmin/);
  });

  test("renders public landing and auth pages cleanly without secret leaks", async ({
    page,
  }) => {
    for (const path of [
      "/",
      "/login",
      "/register",
      "/forgot-password",
      "/reset-password",
    ]) {
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      const html = await page.content();
      expect(html).not.toMatch(/sb_secret_|service_role/i);
    }
  });

  test("shows validation error on empty registration submission", async ({
    page,
  }) => {
    await page.goto("/register");
    await page.getByRole("button", { name: /create employee account/i }).click();
    await expect(page.getByText("Full name is required.")).toBeVisible();
  });

  test("returns 401 JSON for unauthenticated API calls", async ({ request }) => {
    const res = await request.get("/api/tickets");
    expect(res.status()).toBe(401);
    expect(res.headers()["cache-control"]).toMatch(/no-store/i);
  });
});

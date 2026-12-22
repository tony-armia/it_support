/**
 * Reproducible API & security integration tests for Phase 5.
 *
 * Usage:
 *   1. Ensure migrations 1, 2, and 3 are applied in Supabase and .env.local is configured.
 *   2. Start the Next.js server: npm run dev -- -p 3010
 *   3. Run:
 *        $env:API_BASE_URL = "http://localhost:3010"
 *        $env:TEST_EMPLOYEE_EMAIL = "employee@example.com"
 *        $env:TEST_EMPLOYEE_PASSWORD = "..."
 *        $env:TEST_ADMIN_EMAIL = "admin@example.com"
 *        $env:TEST_ADMIN_PASSWORD = "..."
 *        # Optional cross-user isolation checks:
 *        $env:TEST_EMPLOYEE2_EMAIL = "employee2@example.com"
 *        $env:TEST_EMPLOYEE2_PASSWORD = "..."
 *        npm run test:api
 *
 * Without TEST_* credentials, unauthenticated (401), cache-control, and CSRF
 * checks still execute against the running server.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

function loadEnvLocal() {
  const envPath = path.join(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const idx = trimmed.indexOf("=");
    if (idx === -1) continue;
    const key = trimmed.slice(0, idx).trim();
    const val = trimmed.slice(idx + 1).trim();
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const BASE_URL = (process.env.API_BASE_URL || "http://localhost:3010").replace(
  /\/$/,
  ""
);
const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

const SAMPLE_UUID = "00000000-0000-0000-0000-000000000000";

let passed = 0;
let skipped = 0;

async function test(name, fn) {
  await fn();
  passed += 1;
  console.log(`PASS  ${name}`);
}

function skip(name, reason) {
  skipped += 1;
  console.log(`SKIP  ${name} (${reason})`);
}

async function api(routePath, { method = "GET", token, body, rawBody, headers: extraHeaders } = {}) {
  const headers = { ...extraHeaders };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined || rawBody !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${BASE_URL}${routePath}`, {
    method,
    headers,
    body:
      rawBody !== undefined
        ? rawBody
        : body !== undefined
          ? JSON.stringify(body)
          : undefined,
  });

  const json = await res.json().catch(() => null);
  return {
    status: res.status,
    cacheControl: res.headers.get("cache-control") || "",
    json,
  };
}

async function signIn(email, password) {
  const res = await fetch(`${SUPABASE_URL}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_ANON_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ email, password }),
  });
  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(
      `Sign-in failed for ${email}: ${data.error_description || data.msg || res.status}`
    );
  }
  return { token: data.access_token, userId: data.user?.id };
}

async function main() {
  console.log(`Running Phase 5 API & security tests against ${BASE_URL}\n`);

  // 1. Unauthenticated access must fail with 401 and include no-store headers
  const unauthChecks = [
    ["GET /api/tickets (unauth -> 401)", "/api/tickets", "GET"],
    ["GET /api/tickets/:id (unauth -> 401)", `/api/tickets/${SAMPLE_UUID}`, "GET"],
    ["GET /api/tickets/:id/comments (unauth -> 401)", `/api/tickets/${SAMPLE_UUID}/comments`, "GET"],
    ["GET /api/dashboard (unauth -> 401)", "/api/dashboard", "GET"],
    ["GET /api/admin/admins (unauth -> 401)", "/api/admin/admins", "GET"],
  ];

  for (const [label, routePath, method] of unauthChecks) {
    await test(label, async () => {
      const { status, json, cacheControl } = await api(routePath, { method });
      assert.equal(status, 401, `Expected 401, got ${status}: ${JSON.stringify(json)}`);
      assert.equal(json?.error?.code, "UNAUTHORIZED");
      assert.match(cacheControl, /no-store/i);
    });
  }

  // 2. CSRF protection on cookie-mode mutations (no Bearer token)
  await test("POST /api/tickets with cross-site Origin -> 403 CSRF_FORBIDDEN", async () => {
    const { status, json } = await api("/api/tickets", {
      method: "POST",
      headers: { Origin: "https://evil.example" },
      body: { title: "CSRF", description: "Cross-site attempt", priority: "low" },
    });
    assert.equal(status, 403);
    assert.equal(json?.error?.code, "CSRF_FORBIDDEN");
  });

  await test("PATCH /api/tickets/:id without Origin (cookie mode) -> 403 CSRF_FORBIDDEN", async () => {
    const { status, json } = await api(`/api/tickets/${SAMPLE_UUID}`, {
      method: "PATCH",
      body: { status: "resolved" },
    });
    assert.equal(status, 403);
    assert.equal(json?.error?.code, "CSRF_FORBIDDEN");
  });

  await test("DELETE /api/tickets/:id with Sec-Fetch-Site: cross-site -> 403 CSRF_FORBIDDEN", async () => {
    const { status, json } = await api(`/api/tickets/${SAMPLE_UUID}`, {
      method: "DELETE",
      headers: { "Sec-Fetch-Site": "cross-site" },
    });
    assert.equal(status, 403);
    assert.equal(json?.error?.code, "CSRF_FORBIDDEN");
  });

  await test("POST /api/tickets with same-origin Origin but unauth -> 401", async () => {
    const { status, json } = await api("/api/tickets", {
      method: "POST",
      headers: { Origin: BASE_URL },
      body: { title: "Unauth", description: "No cookie", priority: "low" },
    });
    assert.equal(status, 401);
    assert.equal(json?.error?.code, "UNAUTHORIZED");
  });

  await test("Malformed Authorization header -> 401", async () => {
    const { status } = await api("/api/tickets", {
      headers: { Authorization: "Basic abc123" },
    });
    assert.equal(status, 401);
  });

  const empEmail = process.env.TEST_EMPLOYEE_EMAIL;
  const empPassword = process.env.TEST_EMPLOYEE_PASSWORD;
  const adminEmail = process.env.TEST_ADMIN_EMAIL;
  const adminPassword = process.env.TEST_ADMIN_PASSWORD;
  const emp2Email = process.env.TEST_EMPLOYEE2_EMAIL;
  const emp2Password = process.env.TEST_EMPLOYEE2_PASSWORD;

  if (
    !SUPABASE_URL ||
    !SUPABASE_ANON_KEY ||
    !empEmail ||
    !empPassword ||
    !adminEmail ||
    !adminPassword
  ) {
    skip(
      "Authenticated, RBAC, escalation, admin CRUD & cross-user tests",
      "Set Supabase env vars and TEST_EMPLOYEE/TEST_ADMIN credentials"
    );
    console.log(`\nSummary: ${passed} passed, ${skipped} skipped.`);
    return;
  }

  const employee = await signIn(empEmail, empPassword);
  const admin = await signIn(adminEmail, adminPassword);

  // 3. Employee privilege escalation blocked at Supabase Data API (RLS + grants)
  await test("Employee cannot self-promote role directly via Supabase Data API", async () => {
    const res = await fetch(
      `${SUPABASE_URL}/rest/v1/profiles?id=eq.${employee.userId}`,
      {
        method: "PATCH",
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${employee.token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ role: "admin" }),
      }
    );
    assert.ok(
      res.status === 401 || res.status === 403,
      `Expected 401/403 from Supabase Data API, got ${res.status}`
    );
  });

  // 4. Employee create, read, comment, forbidden admin routes
  let createdTicketId;
  await test("Employee POST /api/tickets -> 201", async () => {
    const { status, json, cacheControl } = await api("/api/tickets", {
      method: "POST",
      token: employee.token,
      body: {
        title: `Phase 5 test ${Date.now()}`,
        description: "End-to-end RBAC test ticket.",
        priority: "medium",
      },
    });
    assert.equal(status, 201);
    assert.equal(json?.ticket?.status, "open");
    assert.match(cacheControl, /no-store/i);
    createdTicketId = json.ticket.id;
  });

  await test("Employee GET /api/admin/admins -> 403", async () => {
    const { status } = await api("/api/admin/admins", { token: employee.token });
    assert.equal(status, 403);
  });

  await test("Employee PATCH /api/tickets/:id -> 403", async () => {
    const { status } = await api(`/api/tickets/${createdTicketId}`, {
      method: "PATCH",
      token: employee.token,
      body: { status: "resolved" },
    });
    assert.equal(status, 403);
  });

  await test("Employee DELETE /api/tickets/:id -> 403", async () => {
    const { status } = await api(`/api/tickets/${createdTicketId}`, {
      method: "DELETE",
      token: employee.token,
    });
    assert.equal(status, 403);
  });

  // 5. Admin assign, update priority/status, comment, and delete (cleans up test ticket!)
  await test("Admin GET /api/admin/admins -> 200", async () => {
    const { status, json } = await api("/api/admin/admins", { token: admin.token });
    assert.equal(status, 200);
    assert.ok(json.admins.some((a) => a.id === admin.userId));
  });

  await test("Admin PATCH /api/tickets/:id (assign + priority + status -> 200)", async () => {
    const { status, json } = await api(`/api/tickets/${createdTicketId}`, {
      method: "PATCH",
      token: admin.token,
      body: {
        status: "in_progress",
        priority: "critical",
        assignedTo: admin.userId,
      },
    });
    assert.equal(status, 200);
    assert.equal(json?.ticket?.status, "in_progress");
    assert.equal(json?.ticket?.priority, "critical");
    assert.equal(json?.ticket?.assignedTo, admin.userId);
  });

  await test("Admin cannot assign ticket to an employee -> 400", async () => {
    const { status } = await api(`/api/tickets/${createdTicketId}`, {
      method: "PATCH",
      token: admin.token,
      body: { assignedTo: employee.userId },
    });
    assert.equal(status, 400);
  });

  await test("Admin POST /api/tickets/:id/comments -> 201", async () => {
    const { status } = await api(`/api/tickets/${createdTicketId}/comments`, {
      method: "POST",
      token: admin.token,
      body: { body: "Admin response from Phase 5 test." },
    });
    assert.equal(status, 201);
  });

  if (emp2Email && emp2Password) {
    const emp2 = await signIn(emp2Email, emp2Password);

    await test("Employee 2 GET /api/tickets/:id (cross-user -> 404)", async () => {
      const { status } = await api(`/api/tickets/${createdTicketId}`, {
        token: emp2.token,
      });
      assert.equal(status, 404);
    });

    await test("Employee 2 POST /api/tickets/:id/comments (cross-user -> 404)", async () => {
      const { status } = await api(`/api/tickets/${createdTicketId}/comments`, {
        method: "POST",
        token: emp2.token,
        body: { body: "Unauthorized cross-user comment" },
      });
      assert.equal(status, 404);
    });
  } else {
    skip("Cross-user isolation tests", "Provide TEST_EMPLOYEE2_EMAIL/PASSWORD");
  }

  await test("Admin DELETE /api/tickets/:id -> 200 (cleans up test ticket)", async () => {
    const { status, json } = await api(`/api/tickets/${createdTicketId}`, {
      method: "DELETE",
      token: admin.token,
    });
    assert.equal(status, 200);
    assert.equal(json?.deleted, true);
  });

  console.log(`\nSummary: ${passed} passed, ${skipped} skipped.`);
}

main().catch((error) => {
  console.error("\nFAIL ", error);
  process.exit(1);
});

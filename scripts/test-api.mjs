/**
 * Reproducible API integration tests for Phase 4.
 *
 * Usage:
 *   1. Ensure migrations 1 & 2 are applied in Supabase and .env.local is configured.
 *   2. Start the Next.js server: npm run dev -- -p 3010
 *   3. Run:
 *        API_BASE_URL=http://localhost:3010 \
 *        TEST_EMPLOYEE_EMAIL=employee@example.com \
 *        TEST_EMPLOYEE_PASSWORD=... \
 *        TEST_ADMIN_EMAIL=admin@example.com \
 *        TEST_ADMIN_PASSWORD=... \
 *        npm run test:api
 *      Optional cross-user isolation check (recommended):
 *        TEST_EMPLOYEE2_EMAIL=employee2@example.com \
 *        TEST_EMPLOYEE2_PASSWORD=...
 *
 * If TEST_* credentials are not provided, unauthenticated (401) checks still run
 * and authenticated scenarios print as skipped.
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

async function api(routePath, { method = "GET", token, body, rawBody } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined || rawBody !== undefined) {
    headers["Content-Type"] = "application/json";
  }

  const res = await fetch(`${BASE_URL}${routePath}`, {
    method,
    headers,
    body: rawBody !== undefined ? rawBody : body !== undefined ? JSON.stringify(body) : undefined,
  });

  const json = await res.json().catch(() => null);
  return { status: res.status, json };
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
    throw new Error(`Sign-in failed for ${email}: ${data.error_description || data.msg || res.status}`);
  }
  return data.access_token;
}

async function main() {
  console.log(`Running Phase 4 API tests against ${BASE_URL}\n`);

  // 1. Unauthenticated access must fail with 401
  const unauthChecks = [
    ["GET /api/tickets (unauth -> 401)", "/api/tickets", "GET"],
    ["POST /api/tickets (unauth -> 401)", "/api/tickets", "POST"],
    [`GET /api/tickets/:id (unauth -> 401)`, `/api/tickets/${SAMPLE_UUID}`, "GET"],
    [`PATCH /api/tickets/:id (unauth -> 401)`, `/api/tickets/${SAMPLE_UUID}`, "PATCH"],
    [`GET /api/tickets/:id/comments (unauth -> 401)`, `/api/tickets/${SAMPLE_UUID}/comments`, "GET"],
    [`POST /api/tickets/:id/comments (unauth -> 401)`, `/api/tickets/${SAMPLE_UUID}/comments`, "POST"],
    ["GET /api/dashboard (unauth -> 401)", "/api/dashboard", "GET"],
  ];

  for (const [label, routePath, method] of unauthChecks) {
    await test(label, async () => {
      const { status, json } = await api(routePath, { method });
      assert.equal(status, 401, `Expected 401, got ${status}: ${JSON.stringify(json)}`);
      assert.equal(json?.error?.code, "UNAUTHORIZED");
    });
  }

  await test("Malformed Authorization header -> 401", async () => {
    const res = await fetch(`${BASE_URL}/api/tickets`, {
      headers: { Authorization: "Basic abc123" },
    });
    assert.equal(res.status, 401);
  });

  const empEmail = process.env.TEST_EMPLOYEE_EMAIL;
  const empPassword = process.env.TEST_EMPLOYEE_PASSWORD;
  const adminEmail = process.env.TEST_ADMIN_EMAIL;
  const adminPassword = process.env.TEST_ADMIN_PASSWORD;
  const emp2Email = process.env.TEST_EMPLOYEE2_EMAIL;
  const emp2Password = process.env.TEST_EMPLOYEE2_PASSWORD;

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY || !empEmail || !empPassword || !adminEmail || !adminPassword) {
    skip(
      "Authenticated, RBAC, validation & cross-user tests",
      "Set NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY, TEST_EMPLOYEE_EMAIL/PASSWORD, and TEST_ADMIN_EMAIL/PASSWORD"
    );
    console.log(`\nSummary: ${passed} passed, ${skipped} skipped.`);
    return;
  }

  const employeeToken = await signIn(empEmail, empPassword);
  const adminToken = await signIn(adminEmail, adminPassword);

  // 2. Invalid requests (400)
  await test("GET /api/tickets?status=invalid -> 400", async () => {
    const { status, json } = await api("/api/tickets?status=invalid", { token: employeeToken });
    assert.equal(status, 400);
    assert.equal(json?.error?.code, "VALIDATION_ERROR");
  });

  await test("GET /api/tickets/not-a-uuid -> 400", async () => {
    const { status, json } = await api("/api/tickets/not-a-uuid", { token: employeeToken });
    assert.equal(status, 400);
    assert.equal(json?.error?.code, "INVALID_ID");
  });

  await test("POST /api/tickets with malformed JSON -> 400", async () => {
    const { status, json } = await api("/api/tickets", {
      method: "POST",
      token: employeeToken,
      rawBody: "{bad json",
    });
    assert.equal(status, 400);
    assert.equal(json?.error?.code, "INVALID_JSON");
  });

  await test("POST /api/tickets with disallowed created_by/status/role -> 400", async () => {
    const { status, json } = await api("/api/tickets", {
      method: "POST",
      token: employeeToken,
      body: {
        title: "Spoof attempt",
        description: "Trying to inject fields",
        priority: "high",
        created_by: SAMPLE_UUID,
        status: "resolved",
        role: "admin",
      },
    });
    assert.equal(status, 400);
    assert.equal(json?.error?.code, "VALIDATION_ERROR");
    assert.ok(json?.error?.fieldErrors?.created_by);
    assert.ok(json?.error?.fieldErrors?.status);
    assert.ok(json?.error?.fieldErrors?.role);
  });

  // 3. Employee ticket creation, read, comment, and forbidden status update
  let createdTicketId;
  await test("Employee POST /api/tickets -> 201", async () => {
    const { status, json } = await api("/api/tickets", {
      method: "POST",
      token: employeeToken,
      body: {
        title: `API smoke test ${Date.now()}`,
        description: "Verifying end-to-end PostgreSQL persistence.",
        priority: "high",
      },
    });
    assert.equal(status, 201, `Got ${status}: ${JSON.stringify(json)}`);
    assert.equal(json?.ticket?.status, "open");
    createdTicketId = json.ticket.id;
  });

  await test("Employee GET /api/tickets/:id (own ticket -> 200)", async () => {
    const { status, json } = await api(`/api/tickets/${createdTicketId}`, {
      token: employeeToken,
    });
    assert.equal(status, 200);
    assert.equal(json?.ticket?.id, createdTicketId);
  });

  await test("Employee POST /api/tickets/:id/comments (own ticket -> 201)", async () => {
    const { status, json } = await api(`/api/tickets/${createdTicketId}/comments`, {
      method: "POST",
      token: employeeToken,
      body: { body: "Employee follow-up comment from API test." },
    });
    assert.equal(status, 201);
    assert.equal(json?.comment?.ticketId, createdTicketId);
  });

  await test("Employee GET /api/tickets/:id/comments (own ticket -> 200)", async () => {
    const { status, json } = await api(`/api/tickets/${createdTicketId}/comments`, {
      token: employeeToken,
    });
    assert.equal(status, 200);
    assert.ok(json.comments.length >= 1);
  });

  await test("Employee PATCH /api/tickets/:id -> 403", async () => {
    const { status, json } = await api(`/api/tickets/${createdTicketId}`, {
      method: "PATCH",
      token: employeeToken,
      body: { status: "resolved" },
    });
    assert.equal(status, 403);
    assert.equal(json?.error?.code, "FORBIDDEN");
  });

  // 4. Admin can view all tickets, update status, and read dashboard
  await test("Admin GET /api/tickets includes employee ticket -> 200", async () => {
    const { status, json } = await api("/api/tickets", { token: adminToken });
    assert.equal(status, 200);
    assert.ok(json.tickets.some((t) => t.id === createdTicketId));
  });

  await test("Admin PATCH /api/tickets/:id (disallowed title -> 400)", async () => {
    const { status } = await api(`/api/tickets/${createdTicketId}`, {
      method: "PATCH",
      token: adminToken,
      body: { status: "in_progress", title: "Should be blocked" },
    });
    assert.equal(status, 400);
  });

  await test("Admin PATCH /api/tickets/:id (status -> in_progress -> 200)", async () => {
    const { status, json } = await api(`/api/tickets/${createdTicketId}`, {
      method: "PATCH",
      token: adminToken,
      body: { status: "in_progress" },
    });
    assert.equal(status, 200);
    assert.equal(json?.ticket?.status, "in_progress");
  });

  await test("GET /api/dashboard returns stats and user role -> 200", async () => {
    const empDash = await api("/api/dashboard", { token: employeeToken });
    const adminDash = await api("/api/dashboard", { token: adminToken });
    assert.equal(empDash.status, 200);
    assert.equal(empDash.json?.user?.role, "employee");
    assert.equal(adminDash.status, 200);
    assert.equal(adminDash.json?.user?.role, "admin");
    assert.ok(adminDash.json.stats.total >= empDash.json.stats.total);
  });

  // 5. Cross-user isolation check (requires optional second employee user)
  if (emp2Email && emp2Password) {
    const emp2Token = await signIn(emp2Email, emp2Password);

    await test("Employee 2 GET /api/tickets/:id (Employee 1 ticket -> 404)", async () => {
      const { status } = await api(`/api/tickets/${createdTicketId}`, { token: emp2Token });
      assert.equal(status, 404);
    });

    await test("Employee 2 GET /api/tickets/:id/comments (Employee 1 ticket -> 404)", async () => {
      const { status } = await api(`/api/tickets/${createdTicketId}/comments`, {
        token: emp2Token,
      });
      assert.equal(status, 404);
    });

    await test("Employee 2 POST /api/tickets/:id/comments (Employee 1 ticket -> 404)", async () => {
      const { status } = await api(`/api/tickets/${createdTicketId}/comments`, {
        method: "POST",
        token: emp2Token,
        body: { body: "Should be blocked by RLS" },
      });
      assert.equal(status, 404);
    });

    await test("Employee 2 GET /api/tickets excludes Employee 1 ticket -> 200", async () => {
      const { status, json } = await api("/api/tickets", { token: emp2Token });
      assert.equal(status, 200);
      assert.equal(
        json.tickets.some((t) => t.id === createdTicketId),
        false
      );
    });
  } else {
    skip(
      "Cross-user isolation tests",
      "Provide TEST_EMPLOYEE2_EMAIL and TEST_EMPLOYEE2_PASSWORD to run"
    );
  }

  console.log(`\nSummary: ${passed} passed, ${skipped} skipped.`);
}

main().catch((error) => {
  console.error("\nFAIL ", error);
  process.exit(1);
});

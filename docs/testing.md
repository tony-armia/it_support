# Testing Strategy & Results (`docs/testing.md`)

This document explains how the Internal IT Support Desk application is tested, how to run every layer safely against an isolated test database, and the **actual results** recorded in Phase 6.

## Test Pyramid Strategy

1. **Unit tests (`tests/unit/`) — Vitest**
   Fast, isolated checks for pure functions and business logic (zero real network or database calls).
   - `tests/unit/validation.test.ts` — UUID checks, status filter validation, create/update/comment payload rules, max lengths, empty PATCH rejection, and disallowed-field rejection (`created_by`, `author_id`, `role`, `assigned_to`).
   - `tests/unit/permissions.test.ts` — Role helpers (`isAdminRole`, `canManageTickets`, `canDeleteTickets`, `canViewAllTickets`, `canAccessTicket`, `canPromoteRole`).
   - `tests/unit/security.test.ts` — Open-redirect blocking (`sanitizeNextPath`), CSRF checks (`evaluateSameOriginRequest`), and log secret redaction (`buildSafeErrorSummary`).
   - `tests/unit/ticketService.test.ts` — Service-layer rules with a mocked Supabase client (forced `status: 'open'` on create, admin-only assignee enforcement, stats aggregation, RLS `null` handling, and PostgreSQL `42501` → `403` mapping).

2. **React Component tests (`tests/components/`) — Vitest + React Testing Library**
   Renders real components in `jsdom` and simulates user clicks, typing, and network errors.
   - `tests/components/TicketForm.test.tsx` — Inline validation, whitespace rejection, trimming, reset + success message, and preserving inputs on server/network failure.
   - `tests/components/TicketList.test.tsx` — Loading, empty, filtered-empty, retryable error states, employee vs. admin control visibility, inline delete confirmation (`Delete` → `Cancel` / `Confirm delete`), and comment loading/error/retry/post/success states.
   - `tests/components/AuthForms.test.tsx` — Login errors, open-redirect blocking after login, registration password checks, and verifying `role` is never sent during signup.

3. **API Route Integration tests (`tests/integration/apiRoutes.test.ts`) — Vitest**
   Calls the actual Next.js route handlers (`GET`/`POST`/`PATCH`/`DELETE`) with mocked auth/service boundaries to verify HTTP status codes (`200`, `201`, `400`, `401`, `403`, `404`), CSRF enforcement, `Cache-Control: no-store`, and privilege-escalation rejection without requiring a live database in CI.

4. **Live API, Auth & RLS Integration tests (`scripts/test-api.mjs`)**
   Runs over HTTP against a running Next.js server and an **isolated Supabase test project**. Tests:
   - Unauthenticated `401` + `Cache-Control: no-store` headers on private endpoints.
   - CSRF `403 CSRF_FORBIDDEN` for cross-site or missing `Origin` cookie-mode mutations.
   - Direct privilege-escalation attempt against Supabase Data API (`PATCH /rest/v1/profiles`) returning `401`/`403`.
   - Employee create/comment/`403` on admin endpoints, admin assign/priority/status/delete (cleans up only the synthetic ticket it created), and optional cross-user `404` checks when `TEST_EMPLOYEE2_*` is set.

5. **End-to-End tests (`e2e/`) — Playwright**
   - `e2e/auth-and-security.spec.ts` — Unauthenticated redirects from `/dashboard` and `/admin`, public auth pages render with no secret leaks, client-side validation on `/register`, and `401` API check.
   - `e2e/workflows.spec.ts` — Full employee → admin workflow (login, create ticket, reload persistence, `/admin` `403` block, logout, admin update & delete with inline confirmation). **Safety guard:** skipped unless `E2E_ALLOW_LIVE_DB=true` and synthetic test credentials are set.

## Isolated Test Database Rule

**Never** run destructive integration or E2E tests against production or shared business data:
1. Create a separate **Supabase test project** (or local Supabase stack).
2. Apply all three migrations in `supabase/migrations/` in order.
3. Create synthetic accounts (`employee@example.test`, `employee2@example.test`, `admin@example.test`) and promote only the test admin via `supabase/examples/03_provision_admin.sql`.
4. Point `.env.local` (or shell env vars) at that test project when running `npm run test:api` or `npm run test:e2e`.

## Beginner-Friendly Testing Glossary

- **Test runner (`Vitest`, `Playwright`):** Discovers test files, runs them in isolation, and reports pass/fail summaries.
- **Assertion (`expect(...)`):** A statement checking that actual output matches what we expect (e.g., `expect(res.status).toBe(403)`).
- **Mock (`vi.fn()`, `vi.mock()`):** A lightweight fake replacement for an external dependency (like Supabase or `fetch`) so tests stay fast, repeatable, and safe.
- **Fixture (`tests/fixtures/tickets.ts`):** Reusable synthetic sample objects (`EMPLOYEE_PROFILE`, `SAMPLE_TICKET`) shared across test files.
- **CI workflow (`.github/workflows/ci.yml`):** Automated GitHub Actions checks that run `lint`, `tsc --noEmit`, `vitest run`, and `next build` on every push and pull request to `main`.

## Commands

```powershell
npm run lint          # ESLint
npx tsc --noEmit      # TypeScript type check
npm test              # Vitest unit, component & mocked route integration tests
npm run test:watch    # Vitest watch mode
npm run build         # Production Next.js build
npm run test:api      # Live HTTP/security API tests (needs running server)
npx playwright install chromium   # One-time browser download for E2E
npm run test:e2e      # Playwright E2E tests
```

## Debugging Workflow

1. **Read the first failing assertion** (expected vs. received value).
2. **Isolate the layer:** validation/permissions (`tests/unit/`), UI state (`tests/components/`), route handler (`tests/integration/`), or DB/RLS (`scripts/test-api.mjs` + Supabase SQL Editor).
3. **Check safe server logs:** `src/lib/logging/logger.ts` prints `{ scope, name/code, message }` with tokens, cookies, API keys, and passwords automatically redacted.
4. **Inspect Playwright traces:** when an E2E test fails, open `test-results/.../trace.zip` with `npx playwright show-trace <path>`.

## Actual Phase 6 Test Results (2026-12-22)

### Passed
- `npm run lint` — **0 errors, 0 warnings**
- `npx tsc --noEmit` — **0 errors**
- `npm run build` — **Passed** (clean production bundle, all static/partial-prerender/dynamic routes + Proxy)
- `npm test` (`vitest run`) — **8/8 files, 55/55 tests passed**
  - `tests/unit/validation.test.ts` (16 passed)
  - `tests/unit/permissions.test.ts` (4 passed)
  - `tests/unit/security.test.ts` (9 passed)
  - `tests/unit/ticketService.test.ts` (6 passed)
  - `tests/integration/apiRoutes.test.ts` (9 passed)
  - `tests/components/TicketForm.test.tsx` (3 passed)
  - `tests/components/TicketList.test.tsx` (4 passed)
  - `tests/components/AuthForms.test.tsx` (4 passed)
- `npm run test:api` (against production server on port `3015`, unauth/CSRF/headers) — **10 passed**
- Playwright `auth-and-security.spec.ts` API test (`returns 401 JSON for unauthenticated API calls`) — **1 passed**

### Failed (Environment Prerequisite Missing)
- Playwright browser tests (`auth-and-security.spec.ts` — 3 tests) — **Failed to launch browser** because Playwright's Chromium binary is not yet installed on this machine (`Executable doesn't exist... chrome-headless-shell.exe`). Run `npx playwright install chromium` once to enable them.

### Unexecuted / Skipped (Requires Isolated Test DB Credentials)
- `npm run test:api` live authenticated/RBAC/escalation/cross-user suite — **1 skipped** (requires `TEST_EMPLOYEE_*`, `TEST_ADMIN_*`, and optional `TEST_EMPLOYEE2_*` pointing at an isolated test database).
- Playwright `e2e/workflows.spec.ts` — **1 skipped** (guarded behind `E2E_ALLOW_LIVE_DB=true` and synthetic test account env vars).
- GitHub Actions CI (`.github/workflows/ci.yml`) — **Created locally; not yet triggered on GitHub** until pushed.

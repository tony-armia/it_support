# Application Architecture (`docs/architecture.md`)

## High-Level Overview

```mermaid
flowchart TD
    Browser["Browser (React 19 Client Components)"]
    Proxy["Next.js 16 Proxy (src/proxy.ts)"]
    Pages["Server Component Pages (/dashboard, /admin)"]
    API["REST API Route Handlers (src/app/api/**)"]
    Auth["Auth & CSRF Guards (session.ts, csrf.ts, permissions.ts)"]
    Val["Validation (src/lib/validation/tickets.ts)"]
    Svc["Service Layer (ticketService.ts)"]
    Log["Safe Logger (src/lib/logging/logger.ts)"]
    DB["Supabase Auth + PostgreSQL (RLS + Grants + Triggers)"]

    Browser --> Proxy
    Proxy --> Pages
    Proxy -->|Cookie refresh & redirects| DB
    Browser -->|fetch /api/** + cookies| API
    API --> Auth
    Auth --> Val
    Val --> Svc
    Svc -->|User JWT + anon/publishable key| DB
    API -.-> Log
    Svc -.-> Log
```

## Layer Responsibilities

| Layer | Location | Responsibility |
| --- | --- | --- |
| Presentation (Pages) | `src/app/**/page.tsx` | Server Components, static shells, `<Suspense>` boundaries, and server-side redirect/403 gating |
| Interactive UI | `src/features/**/components/` | Minimal Client Components with consistent loading, empty, error, and success states |
| Client API Wrapper | `src/features/tickets/api/ticketsApi.ts` | Typed `fetch` helpers with `cache: "no-store"` and consistent `ClientApiError` parsing |
| Edge/Proxy Session | `src/proxy.ts`, `src/lib/supabase/proxy.ts` | Refreshes Supabase SSR auth cookies and redirects unauthenticated page requests |
| Route Handlers | `src/app/api/**/route.ts` | HTTP boundary: CSRF check, auth verification, RBAC check, JSON parsing, validation, `no-store` responses |
| Security & Auth | `src/lib/auth/`, `src/lib/security/` | Server `getUser()` verification, role helpers, CSRF Origin verification, open-redirect sanitizer |
| Safe Logging | `src/lib/logging/logger.ts` | Redacts JWTs, Bearer tokens, API keys, cookies, and passwords before writing server errors |
| Validation | `src/lib/validation/tickets.ts` | Allowlist-based payload validation rejecting invalid formats, lengths, and unauthorized fields |
| Data Access / Service | `src/features/tickets/services/ticketService.ts` | Isolates PostgreSQL queries and row-to-domain mapping using the caller's Supabase client |
| Database | `supabase/migrations/` | Tables, constraints, triggers, indexes, least-privilege grants, and RLS policies |

## Security Model (Defense in Depth)

1. **No `service_role` key in app ticket flows:** Every query runs with the public anon/publishable key and the user's verified session cookie or Bearer JWT so PostgreSQL RLS always executes.
2. **Server-verified identity:** `requireAuthenticatedUser()` calls `supabase.auth.getUser()` on every protected request and loads `public.profiles` from PostgreSQL. Client-supplied user IDs, roles, or ownership fields are rejected (`400`) and ignored.
3. **Database-enforced RBAC:**
   - `anon` and `public` have zero table grants.
   - `profiles` is read-only for `authenticated` + `protect_profile_role()` trigger + `handle_new_user()` trigger hardcoding `role = 'employee'`.
   - `tickets` grants `UPDATE` only on `(status, priority, assigned_to, updated_at)` and restricts `UPDATE`/`DELETE` to `public.is_admin()`.
   - `validate_ticket_assignee()` trigger verifies `assigned_to` references an `admin` profile.
4. **CSRF protection:** Cookie-authenticated `POST`, `PATCH`, and `DELETE` requests must pass same-origin `Origin` / `Sec-Fetch-Site` verification (`403 CSRF_FORBIDDEN`).
5. **No cross-user caching:** All private API responses include `Cache-Control: no-store, private` and `Vary: Cookie, Authorization`.
6. **Next.js 16 Cache Components compatibility:** `getServerPageSession()` calls `await connection()` inside `<Suspense>` boundaries so `Date.now()` token expiry checks wait for real requests.

## Pre-Deployment Checklist (STOP Before Deploying)

Before deploying to production:
- [ ] Apply all 3 migrations in `supabase/migrations/` to the target environment.
- [ ] Configure production `Site URL` and `Redirect URLs` in Supabase Auth.
- [ ] Restrict public registration (invite-only or corporate email domain hook) and require MFA for admins.
- [ ] Set `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or `NEXT_PUBLIC_SUPABASE_ANON_KEY`), and `NEXT_PUBLIC_SITE_URL` in the hosting platform.
- [ ] Confirm `npm run lint`, `npx tsc --noEmit`, `npm test`, and `npm run build` pass in GitHub Actions CI.
- [ ] Run `npm run test:api` and `npm run test:e2e` against an isolated staging/test database.
- [ ] Review `npm audit` findings (dev-only vs. runtime dependencies) before release.

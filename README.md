# Internal IT Support Desk

A minimal Internal IT Support Desk web application built with Next.js App Router, TypeScript, Tailwind CSS, and Supabase (PostgreSQL + Auth).

## Current Status: Phase 5 (Complete Auth, RBAC & Admin Workflows)

Phase 5 adds the full authentication lifecycle, automatic `employee` profile creation via PostgreSQL trigger, Next.js 16 `proxy.ts` cookie/session refresh, protected role-based dashboards (`/dashboard` and `/admin`), CSRF protection on cookie-authenticated mutations, `no-store` caching headers on private APIs, and complete administrator ticket workflows (assign, priority, status, comments, delete with confirmation).

### Phase 5 Features
- **Auth lifecycle pages:** `/login`, `/register` (employee-only), `/forgot-password`, `/reset-password`, and `/auth/callback` (with open-redirect sanitization).
- **Persistent sessions & refresh:** Official `@supabase/ssr` integration with Next.js 16 `src/proxy.ts` refreshing expired tokens on page navigation and redirecting unauthenticated visitors away from `/dashboard` and `/admin`.
- **Automatic profile creation:** `public.handle_new_user()` trigger on `auth.users` always inserts `role = 'employee'` (ignores any client-supplied metadata role).
- **Trusted admin provisioning:** No self-promotion UI or API; admins are promoted only via trusted SQL/administrative workflow (`supabase/examples/03_provision_admin.sql`).
- **Role-based dashboards:**
  - `/dashboard` (employees create tickets, view their own tickets, add comments; admins also see all tickets with a link to `/admin`).
  - `/admin` (admins view all tickets, assign admins, update priority/status, respond with comments, and delete tickets with inline confirmation; employees receive a `403` Unauthorized Access state).
- **Protected REST API routes:**
  - `GET`, `POST /api/tickets`
  - `GET`, `PATCH`, `DELETE /api/tickets/:id` (`PATCH`/`DELETE` admin only)
  - `GET`, `POST /api/tickets/:id/comments`
  - `GET /api/dashboard`
  - `GET /api/admin/admins` (admin only)
- **Defense-in-depth security:** Server-side `auth.getUser()` verification, CSRF `Origin`/`Sec-Fetch-Site` checks on cookie-authenticated mutations, `Cache-Control: no-store, private` headers, strict validation rejecting unauthorized fields, least-privilege grants, RLS policies, and role/assignee DB triggers.

## Technology Stack

- **Framework:** Next.js 16 (App Router, `proxy.ts`, Route Handlers)
- **UI Library:** React 19
- **Language:** TypeScript 5
- **Styling:** Tailwind CSS 4
- **Database & Auth:** PostgreSQL + Auth via Supabase (`@supabase/supabase-js`, `@supabase/ssr`)
- **Linting & Tests:** ESLint 10, Node built-in test runner (`node --test`), API integration script

## Project Structure

```text
it_support/
├── scripts/
│   ├── run-next.mjs                                         # Runs Next.js with WASM SWC + Webpack on this machine
│   └── test-api.mjs                                         # Reproducible API & security integration tests
├── src/
│   ├── proxy.ts                                             # Next.js 16 session refresh & page redirects
│   ├── app/
│   │   ├── page.tsx                                         # Minimal landing page
│   │   ├── login/page.tsx                                   # Sign-in page
│   │   ├── register/page.tsx                                # Employee registration page
│   │   ├── forgot-password/page.tsx                         # Request password reset email
│   │   ├── reset-password/page.tsx                          # Set new password from recovery session
│   │   ├── dashboard/page.tsx                               # Protected employee/standard dashboard
│   │   ├── admin/page.tsx                                   # Protected administrator console
│   │   ├── auth/callback/route.ts                           # Email verification & recovery callback
│   │   └── api/
│   │       ├── admin/admins/route.ts                        # GET assignable admins (admin only)
│   │       ├── dashboard/route.ts                           # GET role-scoped stats & profile
│   │       └── tickets/
│   │           ├── route.ts                                 # GET, POST /api/tickets
│   │           └── [id]/
│   │               ├── route.ts                             # GET, PATCH, DELETE /api/tickets/:id
│   │               └── comments/route.ts                    # GET, POST /api/tickets/:id/comments
│   ├── components/layout/AppHeader.tsx
│   ├── features/
│   │   ├── auth/components/                                 # AuthPanel, RegisterForm, ForgotPasswordForm, ResetPasswordForm
│   │   └── tickets/
│   │       ├── api/ticketsApi.ts
│   │       ├── components/                                  # TicketDashboard, TicketForm, TicketList, TicketStats
│   │       └── services/ticketService.ts
│   ├── lib/
│   │   ├── api/errors.ts                                    # ApiError, jsonPrivate (no-store), safe JSON parser
│   │   ├── auth/                                            # session.ts, redirects.ts
│   │   ├── security/csrf.ts                                 # Same-origin CSRF verification
│   │   ├── supabase/                                        # env.ts, client.ts, server.ts, proxy.ts
│   │   └── validation/tickets.ts
│   └── types/                                               # auth.ts, ticket.ts
├── supabase/
│   ├── migrations/
│   │   ├── 20261221090000_create_it_support_schema.sql
│   │   ├── 20261221103000_add_rls_policies_and_grants.sql
│   │   └── 20261222090000_phase5_auth_rbac_and_admin_workflows.sql
│   └── examples/
│       ├── 01_seed_test_data.sql
│       ├── 02_crud_and_verification.sql
│       └── 03_provision_admin.sql
├── tests/
│   ├── validation.test.ts
│   └── redirects.test.ts
├── .env.example
└── package.json
```

## Manual Setup Instructions

### 1. Apply Supabase Migrations (In Order)
Run manually in **Supabase Dashboard → SQL Editor → New query**:
1. `supabase/migrations/20261221090000_create_it_support_schema.sql` *(skip if already applied)*
2. `supabase/migrations/20261221103000_add_rls_policies_and_grants.sql` *(skip if already applied)*
3. `supabase/migrations/20261222090000_phase5_auth_rbac_and_admin_workflows.sql` *(non-destructive; preserves existing profiles, tickets, and comments)*

### 2. Configure Supabase Auth URLs & Email Verification
In **Supabase Dashboard → Authentication**:
- **Sign In / Providers → Email:** Ensure **Confirm email** is enabled for email verification.
- **URL Configuration:**
  - **Site URL:** `http://localhost:3010` (or `http://localhost:3000` if using port 3000)
  - **Redirect URLs:** Add:
    - `http://localhost:3010/auth/callback`
    - `http://localhost:3010/auth/callback?next=/dashboard`
    - `http://localhost:3010/auth/callback?next=/reset-password`

### 3. Environment Variables
Copy `.env.example` to `.env.local` and paste your Supabase Project URL and **anon / publishable** key (either `NEXT_PUBLIC_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` is supported):
```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
```
Never commit `.env.local`, and never place the `service_role` / secret key in `NEXT_PUBLIC_*` variables.

### 4. Provision Administrators (Trusted Process Only)
Use `supabase/examples/03_provision_admin.sql` in the Supabase SQL Editor to promote an existing verified user to `admin`.

### 5. Restricting Registration for Real Internal Company Use
This learning project uses **open email registration** with synthetic test users. Before using it as a real internal company system:
1. **Disable public self-signup** in Supabase Auth (*Allow new users to sign up* → Off) and switch to IT-invited accounts, **OR**
2. **Restrict email domains** (e.g., `@yourcompany.com` only) using a Supabase *Before User Created* Auth Hook (server-side, not just frontend validation).
3. **Require MFA** for administrator accounts.
4. **Configure custom SMTP** and strict **rate limits** on auth endpoints.

## Running & Testing

```powershell
npm install
npm run dev -- -p 3010
```

| Command | Purpose |
| --- | --- |
| `npm run lint` | Run ESLint |
| `npm test` | Run unit tests (`tests/validation.test.ts`, `tests/redirects.test.ts`) |
| `npx tsc --noEmit` | TypeScript type checking |
| `npm run build` | Production build |
| `npm run test:api` | API & security integration tests against a running local server |

### Windows Note (SWC WASM Fallback)
On this machine, Windows Application Control blocks the native `@next/swc-win32-x64-msvc` binary, so `scripts/run-next.mjs` runs Next.js with `@next/swc-wasm-nodejs` and `--webpack` (via `@tailwindcss/postcss`).

## Next Steps (Pending Approval)
Phase 5 ends here. Waiting for approval before proceeding to Phase 6.

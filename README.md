# Internal IT Support Desk

A minimal Internal IT Support Desk web application built for full-stack development learning and demonstration.

## Current Status: Phase 4 (Backend REST APIs & Supabase Integration)

Phase 4 connects the Next.js frontend to PostgreSQL via Supabase using official SDKs, protected Next.js REST API route handlers, server-side authentication and validation, a service/data-access layer, and PostgreSQL Row Level Security (RLS) policies.

### Phase 4 Features
- Browser (`src/lib/supabase/client.ts`) and server (`src/lib/supabase/server.ts`) Supabase clients using environment variables and the public anon key only (no `service_role` key used for normal ticket operations).
- Minimal sign-in and sign-out UI (`AuthPanel`) for existing Supabase Auth test users.
- Protected REST API route handlers:
  - `GET /api/tickets` (supports `?status=all|open|in_progress|resolved`)
  - `POST /api/tickets`
  - `GET /api/tickets/:id`
  - `PATCH /api/tickets/:id` (admin only; `status` updates only)
  - `GET /api/tickets/:id/comments`
  - `POST /api/tickets/:id/comments`
  - `GET /api/dashboard` (returns role-scoped statistics and verified user profile)
- Server-side auth verification (`requireAuthenticatedUser`) supporting browser cookies and `Authorization: Bearer <token>` headers (for Postman/API testing).
- Strict server-side input validation (`src/lib/validation/tickets.ts`) rejecting invalid types, empty values, and disallowed fields (`created_by`, `author_id`, `role`, `assigned_to`, etc.).
- Data-access/service layer (`src/features/tickets/services/ticketService.ts`).
- New migration: `supabase/migrations/20261221103000_add_rls_policies_and_grants.sql` with least-privilege `GRANT`s, `public.is_admin()` helper, and RLS policies.
- Loading, error (with retry), and empty states across dashboard stats, tickets, and comments.

### Permission Model
- **Anonymous / unauthenticated:** No database grants; all protected API routes return `401 Unauthorized`.
- **Employee:** Creates tickets, views own tickets, reads/adds comments on own tickets, sees dashboard counts for own tickets only. Cannot update ticket status (`403 Forbidden`) or access another user's tickets (`404 Not Found`).
- **Admin:** Views all tickets, updates ticket `status`, reads/adds comments on any ticket, sees dashboard counts across all tickets. Cannot edit profiles (prevents role escalation) or delete tickets/comments.

## Technology Stack

- **Framework:** Next.js 16 (App Router & Route Handlers)
- **UI Library:** React 19
- **Language:** TypeScript 5
- **Styling:** Tailwind CSS 4
- **Linting:** ESLint 10
- **Database & Auth:** PostgreSQL + Auth via Supabase (`@supabase/supabase-js`, `@supabase/ssr`)
- **Tests:** Node built-in test runner (`node --test`) + API integration script

## Project Structure

```text
it_support/
├── public/                                   # Static assets
├── scripts/
│   ├── run-next.mjs                          # Runs Next.js with WASM SWC + Webpack on this machine
│   └── test-api.mjs                          # Reproducible API integration test script
├── src/
│   ├── app/
│   │   ├── api/
│   │   │   ├── dashboard/route.ts            # GET /api/dashboard
│   │   │   └── tickets/
│   │   │       ├── route.ts                  # GET, POST /api/tickets
│   │   │       └── [id]/
│   │   │           ├── route.ts              # GET, PATCH /api/tickets/:id
│   │   │           └── comments/route.ts     # GET, POST /api/tickets/:id/comments
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── layout/AppHeader.tsx
│   │   └── ui/                               # Reusable UI primitives (future phases)
│   ├── features/
│   │   ├── auth/components/AuthPanel.tsx     # Minimal sign-in form
│   │   └── tickets/
│   │       ├── api/ticketsApi.ts             # Typed client fetch wrappers
│   │       ├── components/                   # TicketDashboard, TicketForm, TicketList, TicketStats
│   │       └── services/ticketService.ts     # Database data-access layer
│   ├── lib/
│   │   ├── api/errors.ts                     # Consistent JSON errors & JSON body parser
│   │   ├── auth/session.ts                   # Server-side auth + profile verification
│   │   ├── supabase/                         # env.ts, client.ts, server.ts
│   │   └── validation/tickets.ts             # Pure validation functions
│   └── types/
│       ├── auth.ts
│       └── ticket.ts
├── supabase/
│   ├── migrations/
│   │   ├── 20261221090000_create_it_support_schema.sql
│   │   └── 20261221103000_add_rls_policies_and_grants.sql
│   └── examples/
│       ├── 01_seed_test_data.sql
│       └── 02_crud_and_verification.sql
├── tests/
│   └── validation.test.ts                    # Unit tests for validation rules
├── .env.example                              # Template for local environment variables
├── eslint.config.mjs
├── next.config.ts
├── package.json
├── postcss.config.mjs
└── tsconfig.json
```

## Setup Instructions (Manual)

### 1. Install Dependencies
```bash
npm install
```

### 2. Apply Supabase Migrations (SQL Editor)
Do **not** deploy automatically—run both migrations manually in order in **Supabase Dashboard → SQL Editor → New query**:
1. `supabase/migrations/20261221090000_create_it_support_schema.sql` (skip if already applied in Phase 3)
2. `supabase/migrations/20261221103000_add_rls_policies_and_grants.sql`

### 3. Create Test Users & Seed Data
In **Supabase Dashboard → Authentication → Users → Add user → Create new user** (check **Auto Confirm User**):
- `employee@example.com` (role: `employee`)
- `admin@example.com` (role: `admin`)
- *(Optional, for cross-user tests)* `employee2@example.com` (role: `employee`)

Insert matching rows into `public.profiles` (and optionally sample tickets/comments) using `supabase/examples/01_seed_test_data.sql`.

### 4. Configure Environment Variables
Copy `.env.example` to `.env.local` and paste your values from **Supabase Dashboard → Project Settings → API**:
```env
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_OR_PUBLISHABLE_KEY
```
Never commit `.env.local`, and never put the `service_role` key in `NEXT_PUBLIC_*` variables.

### 5. Run Locally
```bash
npm run dev -- -p 3010
```
Open [http://localhost:3010](http://localhost:3010) (use `-p 3000` if port `3000` is free on your machine).

## Available Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server |
| `npm run build` | Compile and build the application for production |
| `npm run start` | Run the production build locally |
| `npm run typegen` | Generate Next.js route helper types |
| `npm run lint` | Run ESLint |
| `npm test` | Run validation unit tests (`node --test`) |
| `npm run test:api` | Run API integration tests against a running local server |

## Postman Testing Guide

1. **Get a Bearer JWT token for a test user:**
   - **Method:** `POST`
   - **URL:** `https://<YOUR_PROJECT_REF>.supabase.co/auth/v1/token?grant_type=password`
   - **Headers:**
     - `apikey`: `<YOUR_ANON_KEY>`
     - `Content-Type`: `application/json`
   - **Body (raw JSON):**
     ```json
     { "email": "employee@example.com", "password": "YOUR_PASSWORD" }
     ```
   - Copy `access_token` from the response. Repeat for `admin@example.com` (and optionally `employee2@example.com`).

2. **Configure Postman Authorization:**
   - Under the request's **Authorization** tab, pick **Bearer Token** and paste `access_token`.

3. **Test endpoints (base URL: `http://localhost:3010`):**
   - `GET /api/dashboard` → `200` with `{ stats, user }`
   - `GET /api/tickets` → `200` with `{ tickets }` (try `?status=open` and `?status=invalid` → `400`)
   - `POST /api/tickets` → `201` with `{ title, description, priority }`
   - `GET /api/tickets/:id` → `200` (own or admin), `400` (bad UUID), `404` (missing or another user's ticket)
   - `PATCH /api/tickets/:id` → `{ "status": "in_progress" }` (`200` for admin, `403` for employee, `400` for disallowed fields like `title`/`created_by`)
   - `GET /api/tickets/:id/comments` → `200` (own or admin), `404` (other employee)
   - `POST /api/tickets/:id/comments` → `201` with `{ "body": "Checking logs" }`
   - Remove the Bearer token and repeat any request → `401 Unauthorized`

## Reproducible Automated API Tests

With the dev server running on port `3010` and `.env.local` configured:
```powershell
$env:API_BASE_URL = "http://localhost:3010"
$env:TEST_EMPLOYEE_EMAIL = "employee@example.com"
$env:TEST_EMPLOYEE_PASSWORD = "YOUR_EMPLOYEE_PASSWORD"
$env:TEST_ADMIN_EMAIL = "admin@example.com"
$env:TEST_ADMIN_PASSWORD = "YOUR_ADMIN_PASSWORD"
# Optional cross-user isolation tests:
$env:TEST_EMPLOYEE2_EMAIL = "employee2@example.com"
$env:TEST_EMPLOYEE2_PASSWORD = "YOUR_EMPLOYEE2_PASSWORD"

npm run test:api
```
*(Running `npm run test:api` without `TEST_*` credentials still verifies all unauthenticated `401` responses.)*

## Windows Note (SWC WASM Fallback)

On this machine, Windows Application Control blocks the native `@next/swc-win32-x64-msvc` binary (`next-swc.win32-x64-msvc.node`), and Next.js 16.5.3's automatic WASM fallback loader has a Windows path-resolution bug. `scripts/run-next.mjs` runs Next.js with `@next/swc-wasm-nodejs` and `--webpack` (via `@tailwindcss/postcss`) without modifying Windows security settings or patching `node_modules`.

## Next Steps (Pending Approval)

Later phases can introduce ticket assignment UI, richer admin workflows, pagination/search, and deployment hardening.

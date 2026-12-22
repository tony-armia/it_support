# Internal IT Support Desk

A minimal Internal IT Support Desk web application built with Next.js App Router, TypeScript, Tailwind CSS, and Supabase (PostgreSQL + Auth).

## Current Status: Phase 6 (Testing, Reliability, CI & Documentation)

Phase 6 completes the codebase audit, hardens error logging and UI feedback states, adds Vitest unit/component/route-integration tests, Playwright E2E specs, a GitHub Actions CI workflow, and comprehensive architecture/testing documentation. **Deployment is intentionally paused pending approval.**

### Phase 6 Additions
- **Safe centralized logging:** `src/lib/logging/logger.ts` redacts JWTs, Bearer tokens, API keys, cookies, and passwords before writing server errors.
- **Permission helpers:** `src/lib/auth/permissions.ts` centralizes RBAC checks for single-source-of-truth testing and reuse.
- **Consistent UX states:** Added success feedback on ticket creation, updates, deletion, and comment creation; added matching client max-length checks, safe sign-out error handling, visible admin assignee load errors, and accurate ticket counts while loading.
- **Automated tests:**
  - Vitest unit tests (`tests/unit/`): validation, permissions, security (CSRF, open redirect, log redaction), and `ticketService`.
  - React Testing Library component tests (`tests/components/`): `TicketForm`, `TicketList`, `AuthPanel`, and `RegisterForm`.
  - API route integration tests (`tests/integration/apiRoutes.test.ts`): route handlers with mocked Supabase boundary.
  - Live HTTP/auth/RLS test script (`scripts/test-api.mjs`) for an isolated Supabase test database.
  - Playwright E2E tests (`e2e/`): public/security checks and guarded employee/admin journeys.
- **GitHub Actions CI:** `.github/workflows/ci.yml` runs `lint`, `tsc --noEmit`, `npm test`, and `npm run build` on every push and pull request to `main`.
- **Documentation:** [docs/testing.md](docs/testing.md) and [docs/architecture.md](docs/architecture.md).

## Documentation

- [docs/architecture.md](docs/architecture.md) — System architecture, layer responsibilities, security model, and pre-deployment checklist.
- [docs/testing.md](docs/testing.md) — Test strategy, isolated test DB rule, beginner glossary, debugging workflow, and actual Phase 6 results.

## Technology Stack

- **Framework:** Next.js 16 (App Router, `proxy.ts`, Route Handlers)
- **UI Library:** React 19
- **Language:** TypeScript 5
- **Styling:** Tailwind CSS 4
- **Database & Auth:** PostgreSQL + Auth via Supabase (`@supabase/supabase-js`, `@supabase/ssr`)
- **Testing & CI:** Vitest 3, React Testing Library, jsdom, Playwright, GitHub Actions
- **Linting:** ESLint 10

## Quick Start

1. Install dependencies:
   ```powershell
   npm install
   ```
2. Copy `.env.example` to `.env.local` and add your Supabase URL and public/anon key (`NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` or `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`).
3. Apply the three SQL migrations in `supabase/migrations/` in order via the **Supabase SQL Editor**.
4. Configure Auth **URL Configuration** (`http://localhost:3010/auth/callback`) and enable **Confirm email**.
5. Start locally:
   ```powershell
   npm run dev -- -p 3010
   ```

## Available Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev -- -p 3010` | Start local development server |
| `npm run build` | Build production bundle |
| `npm run start -- -p 3010` | Run production build locally |
| `npm run typegen` | Generate Next.js route types |
| `npm run lint` | Run ESLint |
| `npm test` | Run Vitest unit, component, and API route tests |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run test:api` | Run live HTTP/security API tests against an isolated test DB |
| `npm run test:e2e` | Run Playwright E2E tests (requires `npx playwright install chromium`) |

## Security & Registration Note

Before using this app as a real internal company system, disable public signup (invite-only) or enforce a corporate email domain via a Supabase Auth Hook, require MFA for admins, and use separate **staging/test** and **production** Supabase projects.

## Windows Note (SWC WASM Fallback)

On this machine, Windows Application Control blocks the native `@next/swc-win32-x64-msvc` binary, so `scripts/run-next.mjs` runs Next.js with `@next/swc-wasm-nodejs` and `--webpack` (via `@tailwindcss/postcss`).

## Status
Phase 6 is complete locally. **STOPPED before deployment** pending review and approval.

# Internal IT Support Desk

A minimal Internal IT Support Desk web application built with Next.js App Router, TypeScript, Tailwind CSS, and Supabase (PostgreSQL + Auth).

## Current Status: Deployment Preparation (Vercel + Supabase + GitHub)

The application has completed Phases 1–6 and is prepared locally for deployment to **Vercel** with **Supabase** and **GitHub Actions CI**. **No remote deployment or database change has been executed.**

### Deployment Prep Additions
- **Vercel / Linux build compatibility:** `scripts/run-next.mjs` now enables the WASM SWC + Webpack fallback **only on Windows** (or when `FORCE_WASM_SWC=1`). Vercel and GitHub Actions Linux builds use Next.js's fast native SWC binary.
- **Security headers:** `next.config.ts` disables `X-Powered-By` and adds `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy`.
- **Production error boundaries:** Added `src/app/error.tsx`, `src/app/global-error.tsx`, and `src/app/not-found.tsx` (no stack traces leaked).
- **Proxy-safe auth callbacks:** `src/app/auth/callback/route.ts` respects `NEXT_PUBLIC_SITE_URL` / `x-forwarded-host` for canonical HTTPS redirects.
- **Environment template:** Updated `.env.example` with `NEXT_PUBLIC_SITE_URL`.
- **Deployment guide:** [docs/deployment.md](docs/deployment.md).

## Documentation

- [docs/deployment.md](docs/deployment.md) — Vercel, Supabase demo environment, env vars, smoke testing, monitoring, and rollback guide.
- [docs/architecture.md](docs/architecture.md) — System architecture, layer responsibilities, security model, and pre-deployment checklist.
- [docs/testing.md](docs/testing.md) — Test strategy, isolated test DB rule, beginner glossary, debugging workflow, and actual results.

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

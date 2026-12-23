# Deployment Guide: Vercel + Supabase + GitHub (`docs/deployment.md`)

This guide walks through deploying the Internal IT Support Desk safely to **Vercel**, backed by a **separate Supabase demo/production project**, with automated checks in **GitHub Actions**.

> **Status:** Prepared locally only. **No remote deployment or database change has been executed.**

---

## 1. Deployment Flow in Simple Terms

1. **GitHub** stores your code (`.env.local` is ignored by `.gitignore`, so secrets stay off GitHub).
2. **GitHub Actions** (`.github/workflows/ci.yml`) runs `lint`, `tsc --noEmit`, `npm test`, and `npm run build` automatically on every push/pull request to `main`.
3. **Vercel** connects to your GitHub repo, builds Next.js natively on Linux (`scripts/run-next.mjs` skips the Windows WASM fallback automatically on Linux), and hosts the app over HTTPS.
4. **Supabase** hosts your PostgreSQL database (with RLS, grants, and triggers) and Authentication service.

---

## 2. Environment Variables

Configure these in **Vercel → Project → Settings → Environment Variables**. Never commit `.env.local`, and **never** put the Supabase `service_role` / secret key in any `NEXT_PUBLIC_*` variable.

| Variable | Required | Example | Purpose |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | **Yes** | `https://<project-ref>.supabase.co` | Supabase project endpoint |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | **Yes*** | `eyJ...` | Public anon key (enforces RLS) |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | **Yes*** | `sb_publishable_...` | Newer Supabase name for the public key (*set either this OR `ANON_KEY`*) |
| `NEXT_PUBLIC_SITE_URL` | **Recommended** | `https://your-app.vercel.app` | Canonical HTTPS origin used by CSRF verification and `/auth/callback` redirects |

---

## 3. Configure a Separate Supabase Demo Environment

Always keep demo/staging separate from any real company data.

1. **Create a new Supabase project** (e.g., `it-support-demo`).
2. **Apply all 3 migrations in exact order** via **Supabase Dashboard → SQL Editor → New query**:
   1. `supabase/migrations/20261221090000_create_it_support_schema.sql`
   2. `supabase/migrations/20261221103000_add_rls_policies_and_grants.sql`
   3. `supabase/migrations/20261222090000_phase5_auth_rbac_and_admin_workflows.sql`
   *(Each migration is wrapped in `begin; ... commit;` so it runs atomically.)*
3. **Verify database security & RLS** using Section A of `supabase/examples/02_crud_and_verification.sql`:
   - Confirm `rowsecurity = true` on `profiles`, `tickets`, and `comments`.
   - Confirm `PUBLIC` and `anon` have **0 grants** on all three tables.
   - Confirm `authenticated` has `SELECT` only on `profiles` (no `INSERT`/`UPDATE`/`DELETE`).
   - Confirm `authenticated` `UPDATE` on `tickets` is restricted to `(status, priority, assigned_to, updated_at)`.
4. **Create synthetic demo accounts** in **Authentication → Users → Add user** (check **Auto Confirm User**):
   - `demo-employee@example.test` (automatically gets `role = 'employee'` via `on_auth_user_created`)
   - `demo-employee2@example.test` (optional, for cross-user isolation checks)
   - `demo-admin@example.test` (starts as `employee`, then promote in Step 5)
5. **Provision the demo admin via trusted SQL** (never from the frontend):
   - Run `supabase/examples/03_provision_admin.sql` with `demo-admin@example.test`.
   - Optionally run `supabase/examples/01_seed_test_data.sql` (adjusted for your demo emails) to populate sample tickets.
6. **Configure Email Auth settings** in **Authentication → Sign In / Providers → Email**:
   - Enable **Confirm email** for real email verification testing.
   - *(Before real company use: disable public self-signup or enforce a corporate email domain hook, require MFA for admins, and set up custom SMTP + rate limits.)*

---

## 4. Step-by-Step Vercel Setup

1. Sign in to [Vercel](https://vercel.com/) and click **Add New → Project**.
2. Import `tony-armia/it_support` from GitHub.
3. Verify build settings (auto-detected):
   - **Framework Preset:** Next.js
   - **Root Directory:** `./`
   - **Install Command:** `npm ci` (or default `npm install`)
   - **Build Command:** `npm run build`
4. Add Environment Variables from Section 2 for **Production** (and optionally **Preview** pointing to a separate test Supabase project).
   - For the first deploy, set `NEXT_PUBLIC_SITE_URL` after Vercel assigns your URL, then trigger a redeploy.
5. Click **Deploy**.
6. Copy your assigned production URL (e.g., `https://it-support-xxx.vercel.app`).
7. Set `NEXT_PUBLIC_SITE_URL` in Vercel **Production** env vars to that exact URL (no trailing slash) and **Redeploy**.
8. **Update Supabase Auth URLs** (**Supabase Dashboard → Authentication → URL Configuration**):
   - **Site URL:** `https://your-app.vercel.app`
   - **Redirect URLs:**
     - `https://your-app.vercel.app/auth/callback`
     - `https://your-app.vercel.app/auth/callback?next=/dashboard`
     - `https://your-app.vercel.app/auth/callback?next=/reset-password`
     - *(Optional for local dev)* keep `http://localhost:3010/auth/callback`

*(Note: Vercel's free hobby plan or preview URLs can change per PR—add wildcard preview URLs only if needed, e.g., `https://it-support-*-yourteam.vercel.app/auth/callback`.)*

---

## 5. Post-Deployment Smoke Test Checklist

Run these against your live demo URL:

- [ ] Public pages return `200`: `/`, `/login`, `/register`, `/forgot-password`, `/reset-password`.
- [ ] Security headers present (inspect response headers in browser DevTools → Network): `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and no `X-Powered-By`.
- [ ] Unauthenticated `/dashboard` and `/admin` redirect (`307`) to `/login?next=...`.
- [ ] Unauthenticated `GET /api/tickets` returns `401` JSON with `Cache-Control: no-store, private`.
- [ ] Cross-site `POST /api/tickets` (with `Origin: https://evil.example`) returns `403 CSRF_FORBIDDEN`.
- [ ] Sign in as **employee**: create a ticket, add a comment, refresh page (confirm persistence), confirm `/admin` shows **Unauthorized Access (403)**.
- [ ] Verify employee **cannot** modify their own role via Supabase Data API (`PATCH /rest/v1/profiles` returns `401`/`403`).
- [ ] Sign in as **employee 2** (if created): confirm employee 1's ticket is hidden and returns `404` on `/api/tickets/:id`.
- [ ] Sign in as **admin**: open `/admin`, assign ticket to admin, update priority & status, comment, refresh, then delete the synthetic test ticket with inline confirmation.
- [ ] Sign out and verify `/dashboard` redirects back to `/login`.
- [ ] Trigger `/forgot-password` → verify email link redirects cleanly back to `https://your-app.vercel.app/auth/callback?next=/reset-password`.
- [ ] Visit a nonexistent URL (e.g., `/does-not-exist`) → confirm clean styled `404` page.

---

## 6. Monitoring & Safe Production Logging

- **Vercel Logs:** **Project → Logs** captures runtime errors, status codes, and server `console.error` output.
  - `src/lib/logging/logger.ts` automatically redacts JWTs, Bearer tokens, API keys, cookies, and passwords before writing errors.
  - `src/app/error.tsx` and `src/app/global-error.tsx` hide internal stack traces from users and show only a safe Next.js `digest` reference ID.
- **Supabase Monitoring:**
  - **Database → Advisors → Security Advisor** — verify no unexpected RLS warnings.
  - **Logs → Auth Logs & Postgres Logs** — monitor failed logins, rate-limit events, and `42501` permission denials.
- **Optional Future Hardening:** Add a strict nonce-based Content-Security-Policy (CSP), enable Supabase Auth CAPTCHA/rate limits, enable MFA for admins, and set up uptime monitoring (e.g., Better Stack / UptimeRobot).

---

## 7. Rollback Instructions

### Application Rollback (Fastest — Zero Downtime)
1. Open **Vercel → Project → Deployments**.
2. Find the previous healthy production deployment.
3. Click **`...` → Promote to Production** (Instant Rollback).

### Code Rollback (Git)
```powershell
git revert <bad-commit-sha>
git push origin main
```
Vercel automatically rebuilds and deploys the reverted commit once GitHub Actions CI passes.

### Database Rollback Caution
- Never blindly `DROP TABLE` on a database with real data.
- Keep migrations **additive** (`CREATE ... IF NOT EXISTS`, `ALTER TABLE ... ADD COLUMN`).
- For a bad policy or trigger change, apply a **new forward-fix migration** (e.g., `20261224000000_fix_policy.sql`) or restore from a Supabase backup (**Database → Backups**).

---

## 8. Remaining Manual Steps Before Going Live

1. Create the separate Supabase demo/production project and apply the 3 migrations in order.
2. Create synthetic demo accounts and promote the demo admin via `supabase/examples/03_provision_admin.sql`.
3. Import `tony-armia/it_support` into Vercel and configure the environment variables in Section 2.
4. Update Supabase Auth **Site URL** and **Redirect URLs** with the real Vercel HTTPS URL.
5. Push these deployment-prep commits to GitHub and verify **GitHub Actions CI** passes on Linux (first real Linux build using native SWC!).
6. Run the smoke tests in Section 5 (and optionally `npm run test:api` / `npm run test:e2e` against the demo Supabase project).
7. Review dev-only `npm audit` warnings (`npm audit --omit=dev` has **0 vulnerabilities**; 5 warnings exist only in dev/test transitive packages).

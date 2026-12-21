# Internal IT Support Desk

A minimal Internal IT Support Desk web application built for full-stack development learning and demonstration.

## Current Status: Phase 2 (Interactive Frontend, In-Memory Data)

Phase 2 implements a working client-side IT Support Desk dashboard using React state (`useState`), typed TypeScript models, reusable components, form validation, status updates, status filtering, and dynamic summary statistics.

> **Important:** Tickets live in React memory only. There is no `localStorage`, database, authentication, or backend API yet—refreshing the browser resets the ticket list.

### Phase 2 Features
- Typed `Ticket` model (`id`, `title`, `description`, `priority`, `status`, `createdAt`) in `src/types/ticket.ts`
- Reusable components: `TicketStats`, `TicketForm`, `TicketList`, and `TicketDashboard`
- Ticket creation form with required-field validation and inline error messages
- Status updates (`Open`, `In Progress`, `Resolved`) and status filtering (`All`, `Open`, `In Progress`, `Resolved`)
- Dynamic dashboard statistics derived directly from the current ticket list
- Empty states for both zero tickets and zero filter matches

## Technology Stack

**Installed in Phase 1**
- **Framework:** Next.js 16 (App Router)
- **UI Library:** React 19
- **Language:** TypeScript 5
- **Styling:** Tailwind CSS 4
- **Linting:** ESLint 10

**Planned for Later Phases**
- **Database:** PostgreSQL via Supabase
- **Authentication:** Supabase Auth
- **Backend API:** Next.js REST API route handlers (`src/app/api/`)

## Project Structure

```text
it_support/
├── public/                 # Static assets (SVGs, images, icons)
├── src/
│   ├── app/                # Next.js App Router (routes, layouts, pages)
│   │   ├── api/            # Future REST API route handlers
│   │   ├── globals.css     # Global styles and Tailwind CSS entry point
│   │   ├── layout.tsx      # Root HTML layout shared across all routes
│   │   └── page.tsx        # Dashboard route (/) rendering TicketDashboard
│   ├── components/
│   │   ├── layout/         # App shell components (e.g., AppHeader)
│   │   └── ui/             # Reusable UI primitives (future phases)
│   ├── features/
│   │   └── tickets/
│   │       └── components/ # TicketDashboard, TicketForm, TicketList, TicketStats
│   ├── lib/                # Shared helpers and future Supabase client
│   └── types/
│       └── ticket.ts       # Shared Ticket types, interfaces, and label/option constants
├── scripts/
│   └── run-next.mjs        # Runs Next.js with WASM SWC + Webpack on this machine
├── eslint.config.mjs       # ESLint configuration
├── next.config.ts          # Next.js configuration
├── package.json            # Dependencies and npm scripts
├── postcss.config.mjs      # PostCSS config for Tailwind CSS in Webpack mode
└── tsconfig.json           # TypeScript compiler configuration
```

## Prerequisites

- **Node.js** (LTS or newer; this project was initialized with `v24.19.0`)
- **npm** (included with Node.js; this project was initialized with `11.17.0`)
- **Git**

## Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```

2. Start the development server:
   ```bash
   npm run dev
   ```

3. Open [http://localhost:3000](http://localhost:3000) in your browser.

## Available Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the local development server with hot reloading |
| `npm run build` | Compile and build the application for production |
| `npm run start` | Run the production build locally (after `npm run build`) |
| `npm run typegen` | Generate Next.js route TypeScript helper types (`LayoutProps`, etc.) |
| `npm run lint` | Run ESLint to check for code quality and style issues |

## Windows Note (SWC WASM Fallback)

On this machine, Windows Application Control blocks the native `@next/swc-win32-x64-msvc` binary (`next-swc.win32-x64-msvc.node`), and Next.js 16.5.3's automatic WASM fallback loader has a Windows path-resolution bug.

To keep the app running cleanly without modifying Windows security settings or patching `node_modules`:
- `@next/swc-wasm-nodejs` is installed as a `devDependency`.
- `@tailwindcss/postcss` and `postcss.config.mjs` handle Tailwind CSS compilation in Webpack mode.
- `scripts/run-next.mjs` points Next.js at `@next/swc-wasm-nodejs` and runs `dev`/`build` with `--webpack` (since WASM bindings do not support Turbopack).

If you later run on a machine where native SWC binaries are allowed (e.g., Linux, macOS, WSL2, or an allowlisted Windows setup), you can simplify the `package.json` scripts back to plain `next dev`, `next build`, and `next start`.

## Next Steps (Pending Approval)

Later phases will incrementally introduce:
- REST API route handlers under `src/app/api/`
- Supabase PostgreSQL database integration
- Supabase Auth and protected routes
- Role-based permissions

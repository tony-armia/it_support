import Link from "next/link";

export function AppHeader() {
  return (
    <header className="border-b border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-4 px-6">
        <div className="flex items-center gap-5">
          <Link
            href="/"
            className="text-sm font-semibold tracking-tight text-zinc-900 dark:text-zinc-100"
          >
            IT Support Desk
          </Link>
          <nav
            aria-label="Main navigation"
            className="flex items-center gap-4 text-sm text-zinc-600 dark:text-zinc-400"
          >
            <Link
              href="/dashboard"
              className="hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              Dashboard
            </Link>
            <Link
              href="/admin"
              className="hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              Admin
            </Link>
            <Link
              href="/login"
              className="hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="hover:text-zinc-900 dark:hover:text-zinc-100"
            >
              Register
            </Link>
          </nav>
        </div>
        <span className="hidden rounded border border-zinc-200 px-2 py-0.5 text-xs font-medium text-zinc-600 sm:inline-block dark:border-zinc-800 dark:text-zinc-400">
          Phase 5 · Auth &amp; RBAC
        </span>
      </div>
    </header>
  );
}

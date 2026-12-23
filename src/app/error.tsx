"use client";

import Link from "next/link";
import { useEffect } from "react";

interface ErrorPageProps {
  error: Error & { digest?: string };
  reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    // Log only the non-sensitive digest/type client-side.
    console.error("[Route Error]", {
      name: error.name,
      digest: error.digest,
    });
  }, [error]);

  return (
    <section
      role="alert"
      className="mx-auto max-w-lg space-y-4 rounded-lg border border-red-200 bg-red-50 p-6 text-red-900 dark:border-red-900 dark:bg-red-950/60 dark:text-red-200"
    >
      <div className="space-y-1">
        <h1 className="text-lg font-semibold">Something went wrong</h1>
        <p className="text-sm">
          An unexpected error occurred while loading this page. No sensitive
          details have been exposed.
        </p>
        {error.digest && (
          <p className="text-xs opacity-80">Reference ID: {error.digest}</p>
        )}
      </div>

      <div className="flex flex-wrap gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="rounded-md bg-zinc-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          Try again
        </button>
        <Link
          href="/dashboard"
          className="rounded-md border border-red-300 px-3 py-1.5 text-xs font-medium hover:bg-red-100 dark:border-red-800 dark:hover:bg-red-900/50"
        >
          Return to Dashboard
        </Link>
      </div>
    </section>
  );
}

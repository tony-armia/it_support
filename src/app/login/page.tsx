import { Suspense } from "react";
import { AuthPanel } from "@/features/auth/components/AuthPanel";

interface LoginPageProps {
  searchParams: Promise<{ next?: string; error?: string }>;
}

function mapErrorCode(code: string | undefined): string | null {
  if (code === "auth_callback_failed") {
    return "Email verification or recovery link is invalid or expired. Please try again.";
  }
  if (code === "session_expired") {
    return "Your session has expired. Please sign in again.";
  }
  return null;
}

async function LoginContent({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  return (
    <AuthPanel
      nextPath={params.next}
      initialError={mapErrorCode(params.error)}
    />
  );
}

export default function LoginPage({ searchParams }: LoginPageProps) {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md rounded-lg border border-dashed border-zinc-300 bg-white p-6 text-center text-sm text-zinc-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400">
          Loading sign-in form...
        </div>
      }
    >
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}

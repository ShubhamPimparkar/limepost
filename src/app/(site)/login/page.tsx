import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { safeNextPath } from "@/lib/auth/roles";
import { getViewer } from "@/lib/auth/viewer";
import { hasSupabaseEnv } from "@/lib/supabase/env";
import { signInWithProvider } from "./actions";
import { EmailLoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Sign in",
  robots: { index: false, follow: false },
};

/** Social sign-in buttons appear only for providers switched on in Supabase (see README). */
const providers = (process.env.NEXT_PUBLIC_AUTH_PROVIDERS ?? "")
  .split(",")
  .map((p) => p.trim().toLowerCase())
  .filter((p): p is "google" | "github" => p === "google" || p === "github");
const providerLabel = { google: "Continue with Google", github: "Continue with GitHub" } as const;

type Props = { searchParams: Promise<{ next?: string; error?: string }> };

const errors: Record<string, string> = {
  auth: "That sign-in link is invalid or has expired. Request a new one.",
  provider: "That sign-in option isn't available right now. Try email instead.",
  deleted: "Your account and everything tied to it has been deleted.",
};

export default async function LoginPage({ searchParams }: Props) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  if (await getViewer()) redirect(next);

  return (
    <div className="mx-auto flex max-w-md flex-col gap-8 px-4 py-16 sm:px-6">
      <div>
        <h1 className="font-display text-4xl font-bold tracking-tight">Sign in</h1>
        <p className="text-muted mt-2">
          Comment, save stories and, for our writers, open the newsroom.
        </p>
      </div>

      {params.error && errors[params.error] ? (
        <p role="alert" className="border-border bg-surface rounded-xl border p-4 text-sm">
          {errors[params.error]}
        </p>
      ) : null}

      {hasSupabaseEnv() ? (
        <div className="border-border bg-surface flex flex-col gap-6 rounded-[var(--radius-card)] border p-6">
          {providers.length > 0 ? (
            <>
              <form action={signInWithProvider} className="flex flex-col gap-3">
                <input type="hidden" name="next" value={next} />
                {providers.map((provider) => (
                  <button
                    key={provider}
                    name="provider"
                    value={provider}
                    className="border-border hover:bg-surface-2 h-12 rounded-xl border font-semibold"
                  >
                    {providerLabel[provider]}
                  </button>
                ))}
              </form>
              <div className="text-muted flex items-center gap-3 text-xs" aria-hidden>
                <span className="bg-border h-px flex-1" /> or{" "}
                <span className="bg-border h-px flex-1" />
              </div>
            </>
          ) : null}
          <EmailLoginForm next={next} />
        </div>
      ) : (
        <p className="border-border bg-surface text-muted rounded-xl border p-4 text-sm">
          Sign-in needs Supabase. Add the Supabase URL and key to <code>.env.local</code>.
        </p>
      )}
    </div>
  );
}

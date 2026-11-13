"use client";

import { useActionState } from "react";
import { signInWithEmail, type LoginState } from "./actions";

export function EmailLoginForm({ next }: { next: string }) {
  const [state, formAction, pending] = useActionState<LoginState, FormData>(signInWithEmail, null);

  return (
    <form action={formAction} className="flex flex-col gap-3">
      <input type="hidden" name="next" value={next} />
      <label htmlFor="email" className="text-sm font-semibold">
        Email
      </label>
      <input
        id="email"
        name="email"
        type="email"
        autoComplete="email"
        required
        placeholder="you@example.com"
        className="border-border bg-background focus:border-border-strong h-12 rounded-xl border px-4 outline-none"
      />
      <button
        type="submit"
        disabled={pending}
        className="bg-accent text-accent-foreground h-12 rounded-xl font-semibold disabled:opacity-60"
      >
        {pending ? "Sending…" : "Email me a sign-in link"}
      </button>
      <p
        role="status"
        aria-live="polite"
        className={state?.ok ? "text-accent-ink text-sm" : "text-sm text-[var(--topic-news)]"}
      >
        {state?.message}
      </p>
    </form>
  );
}

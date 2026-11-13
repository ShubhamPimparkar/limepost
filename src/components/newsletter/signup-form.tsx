"use client";

import Link from "next/link";
import { useActionState } from "react";
import { subscribeAction, type SignupState } from "@/app/(site)/newsletter/actions";
import { cn } from "@/lib/utils";
import { FrequencyPicker, TopicPicker } from "./topic-picker";

type Variant = "hero" | "card" | "full";

/** Newsletter sign-up. Double opt-in: the server emails a confirmation link. */
export function SignupForm({ variant = "card" }: { variant?: Variant }) {
  const [state, action, pending] = useActionState<SignupState, FormData>(subscribeAction, null);
  const hero = variant === "hero";
  const id = `newsletter-email-${variant}`;

  if (state?.ok) {
    return (
      <p
        role="status"
        className={cn(
          "rounded-2xl p-5 font-semibold",
          hero ? "bg-accent-foreground/10" : "bg-surface-2",
        )}
      >
        {state.message}
      </p>
    );
  }

  return (
    <form action={action} className="relative flex flex-col gap-5">
      {/* Honeypot for bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-px w-px overflow-hidden">
        <label>
          Company <input name="company" tabIndex={-1} autoComplete="off" />
        </label>
      </div>

      {variant === "full" ? (
        <>
          <FrequencyPicker />
          <TopicPicker />
        </>
      ) : hero ? (
        <FrequencyPicker tone="accent" />
      ) : (
        <input type="hidden" name="frequency" value="weekly" />
      )}

      <div className="flex flex-col gap-2">
        <label htmlFor={id} className={cn("text-sm font-semibold", hero && "sr-only")}>
          Email address
        </label>
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            id={id}
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@example.com"
            className={cn(
              "h-12 min-w-0 flex-1 rounded-full border px-5 outline-none",
              hero
                ? "border-accent-foreground/25 placeholder:text-accent-foreground/55 bg-white/70 text-[#0b0c10] focus:bg-white"
                : "border-border bg-background focus:border-border-strong",
            )}
          />
          <button
            disabled={pending}
            className={cn(
              "h-12 shrink-0 rounded-full px-6 font-semibold disabled:opacity-60",
              hero ? "bg-accent-foreground text-accent" : "bg-accent text-accent-foreground",
            )}
          >
            {pending ? "Signing up…" : "Subscribe"}
          </button>
        </div>
        {state && !state.ok ? (
          <p
            role="alert"
            className={cn("text-sm font-semibold", !hero && "text-[var(--topic-news)]")}
          >
            {state.message}
          </p>
        ) : null}
        <p className={cn("text-xs", hero ? "opacity-75" : "text-muted")}>
          Free. Unsubscribe any time. See our{" "}
          <Link href="/privacy" className="underline">
            privacy policy
          </Link>
          .
          {variant !== "full" ? (
            <>
              {" "}
              <Link href="/newsletter" className="underline">
                Pick your topics
              </Link>
            </>
          ) : null}
        </p>
      </div>
    </form>
  );
}

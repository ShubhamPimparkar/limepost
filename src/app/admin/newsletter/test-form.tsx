"use client";

import { useActionState } from "react";
import { cn } from "@/lib/utils";
import { sendTestDigest, type TestState } from "./actions";

export function TestSendForm() {
  const [state, action, pending] = useActionState<TestState, FormData>(sendTestDigest, null);
  const button =
    "border-border hover:bg-surface-2 h-11 rounded-full border px-5 text-sm font-semibold disabled:opacity-60";
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <button name="kind" value="weekly" disabled={pending} className={button}>
        Send me the weekly digest
      </button>
      <button name="kind" value="daily" disabled={pending} className={button}>
        Send me the daily digest
      </button>
      <p
        role="status"
        className={cn("text-sm", state?.ok ? "text-accent-ink" : "text-[var(--topic-news)]")}
      >
        {pending ? "Sending…" : state?.message}
      </p>
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { cn } from "@/lib/utils";
import { runDeskNow, type RunState } from "./actions";

export function RunNowForm() {
  const [state, action, pending] = useActionState<RunState>(runDeskNow, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <button
        disabled={pending}
        className="border-border hover:bg-surface-2 h-11 rounded-full border px-5 text-sm font-semibold disabled:opacity-60"
      >
        {pending ? "Writing a story… (up to 2 min)" : "Write one story now"}
      </button>
      <p
        role="status"
        className={cn("text-sm", state?.ok ? "text-accent-ink" : "text-[var(--topic-news)]")}
      >
        {pending ? "" : state?.message}
      </p>
    </form>
  );
}

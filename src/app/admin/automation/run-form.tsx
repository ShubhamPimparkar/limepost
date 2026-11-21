"use client";

import { useActionState } from "react";
import { cn } from "@/lib/utils";
import { fillCoversNow, runDeskNow, type RunState } from "./actions";

export function RunNowForm() {
  // A timeout or a page from before the last deploy throws instead of returning: show it here
  // rather than replacing the whole admin page with an error screen.
  const [state, action, pending] = useActionState<RunState>(async () => {
    try {
      return await runDeskNow();
    } catch {
      return {
        ok: false,
        message:
          "The run didn't finish (it may have timed out, or the site was just updated). Reload the page and check Recent activity.",
      };
    }
  }, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <button
        disabled={pending}
        className="border-border hover:bg-surface-2 h-11 rounded-full border px-5 text-sm font-semibold disabled:opacity-60"
      >
        {pending ? "Writing a story… (up to 4 min)" : "Write one story now"}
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

export function FillCoversForm() {
  const [state, action, pending] = useActionState<RunState>(async () => {
    try {
      return await fillCoversNow();
    } catch {
      return { ok: false, message: "That didn't finish. Reload the page and try again." };
    }
  }, null);
  return (
    <form action={action} className="flex flex-wrap items-center gap-3">
      <button
        disabled={pending}
        className="border-border hover:bg-surface-2 h-11 rounded-full border px-5 text-sm font-semibold disabled:opacity-60"
      >
        {pending ? "Drawing covers… (up to 4 min)" : "Add AI covers to drafts missing one"}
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

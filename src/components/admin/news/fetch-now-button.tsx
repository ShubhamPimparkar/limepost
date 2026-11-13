"use client";

import { RefreshCw } from "lucide-react";
import { useActionState } from "react";
import { fetchNow, type FetchState } from "@/app/admin/news/actions";
import { cn } from "@/lib/utils";

export function FetchNowButton({
  sourceId,
  compact = false,
}: {
  sourceId?: string;
  compact?: boolean;
}) {
  const [state, action, pending] = useActionState<FetchState, FormData>(fetchNow, null);
  return (
    <form action={action} className={cn("flex items-center gap-3", compact ? "" : "flex-wrap")}>
      {sourceId ? <input type="hidden" name="sourceId" value={sourceId} /> : null}
      <button
        type="submit"
        disabled={pending}
        aria-label={compact ? "Fetch this source now" : undefined}
        className={cn(
          "flex items-center gap-2 rounded-xl text-sm font-semibold transition disabled:opacity-60",
          compact
            ? "border-border hover:bg-surface-2 size-9 justify-center border"
            : "bg-accent text-accent-foreground h-11 px-5 hover:brightness-95",
        )}
      >
        <RefreshCw aria-hidden className={cn("size-4", pending && "animate-spin")} />
        {compact ? null : pending ? "Fetching…" : "Fetch now"}
      </button>
      {!compact ? (
        <p
          role="status"
          aria-live="polite"
          className={cn("text-sm", state && !state.ok ? "text-[var(--topic-news)]" : "text-muted")}
        >
          {state?.message}
        </p>
      ) : null}
    </form>
  );
}

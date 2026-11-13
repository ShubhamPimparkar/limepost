"use client";

import { useActionState } from "react";
import { FrequencyPicker, TopicPicker } from "@/components/newsletter/topic-picker";
import { cn } from "@/lib/utils";
import { savePreferences, type PrefsState } from "../actions";

export function PrefsForm({
  token,
  frequency,
  topics,
}: {
  token: string;
  frequency: "daily" | "weekly";
  topics: string[];
}) {
  const [state, action, pending] = useActionState<PrefsState, FormData>(savePreferences, null);
  return (
    <form action={action} className="flex flex-col gap-6">
      <input type="hidden" name="token" value={token} />
      <FrequencyPicker value={frequency} />
      <TopicPicker selected={topics} />
      <div className="flex items-center gap-4">
        <button
          disabled={pending}
          className="bg-accent text-accent-foreground h-11 rounded-full px-6 text-sm font-semibold disabled:opacity-60"
        >
          {pending ? "Saving…" : "Save preferences"}
        </button>
        <p
          role="status"
          className={cn("text-sm", state?.ok ? "text-accent-ink" : "text-[var(--topic-news)]")}
        >
          {state?.message}
        </p>
      </div>
    </form>
  );
}

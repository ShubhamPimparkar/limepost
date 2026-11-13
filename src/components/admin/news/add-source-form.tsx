"use client";

import { Plus } from "lucide-react";
import { useActionState } from "react";
import { addSource, type SourceState } from "@/app/admin/news/actions";
import { cn } from "@/lib/utils";

const field =
  "w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:border-[var(--accent)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--accent)_25%,transparent)]";

export function AddSourceForm({ categories }: { categories: { slug: string; name: string }[] }) {
  const [state, action, pending] = useActionState<SourceState, FormData>(addSource, null);
  return (
    <form action={action} className="flex flex-col gap-4">
      <div className="grid gap-3 md:grid-cols-[1fr_2fr_auto_auto] md:items-end">
        <div className="flex flex-col gap-1.5">
          <label htmlFor="src-name" className="text-sm font-semibold">
            Name
          </label>
          <input
            id="src-name"
            name="name"
            required
            maxLength={80}
            placeholder="BBC News — India"
            className={field}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="src-url" className="text-sm font-semibold">
            Feed URL
          </label>
          <input
            id="src-url"
            name="feedUrl"
            type="url"
            required
            placeholder="https://example.com/rss.xml"
            className={field}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="src-topic" className="text-sm font-semibold">
            Topic
          </label>
          <select
            id="src-topic"
            name="category"
            className={field}
            defaultValue={categories[0]?.slug}
          >
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <button
          type="submit"
          disabled={pending}
          className="bg-accent text-accent-foreground flex h-[42px] items-center justify-center gap-2 rounded-xl px-5 text-sm font-semibold disabled:opacity-60"
        >
          <Plus aria-hidden className="size-4" />
          {pending ? "Checking feed…" : "Add source"}
        </button>
      </div>
      <p
        role="status"
        aria-live="polite"
        className={cn("text-sm", state?.ok ? "text-accent-ink" : "text-[var(--topic-news)]")}
      >
        {state?.message}
      </p>
    </form>
  );
}

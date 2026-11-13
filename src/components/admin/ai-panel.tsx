"use client";

import { Sparkles } from "lucide-react";
import { useActionState, useState } from "react";
import { generateDraft, type AiPanelState } from "@/app/admin/ai/actions";
import { cn } from "@/lib/utils";
import { PanelHeader, paneSection } from "./panel";

export type AppliedDraft = NonNullable<NonNullable<AiPanelState>["draft"]> & { headline: string };

type Props = {
  source: { name: string | null; url: string | null };
  hasBody: boolean;
  onApply: (draft: AppliedDraft) => void;
};

const field =
  "w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none placeholder:text-muted focus:border-[var(--accent)] focus:ring-2 focus:ring-[color-mix(in_srgb,var(--accent)_25%,transparent)]";

/**
 * Lives inside the main editor <form>, so its buttons use `formAction` to send the whole form
 * (headline, topic, standfirst…) plus the brief to the AI action — no nested form needed.
 */
export function AiPanel({ source, hasBody, onApply }: Props) {
  const [state, action, pending] = useActionState<AiPanelState, FormData>(generateDraft, null);
  const [dismissed, setDismissed] = useState<AiPanelState>(null);
  const [headlineIndex, setHeadlineIndex] = useState(0);
  const [confirmReplace, setConfirmReplace] = useState(false);
  const draft = state?.draft && state !== dismissed ? state.draft : null;

  // A button with a function formAction can't carry name/value (React uses them internally),
  // so each button stamps its mode onto the form data before calling the action.
  const runAs = (mode: "source" | "brief") => (formData: FormData) => {
    formData.set("mode", mode);
    action(formData);
  };

  const apply = () => {
    if (!draft) return;
    if (hasBody && !confirmReplace) {
      setConfirmReplace(true);
      return;
    }
    onApply({ ...draft, headline: draft.headlines[headlineIndex] ?? draft.headlines[0] ?? "" });
    setDismissed(state);
    setConfirmReplace(false);
  };

  const words = draft
    ? draft.html
        .replace(/<[^>]+>/g, " ")
        .split(/\s+/)
        .filter(Boolean).length
    : 0;

  return (
    <section aria-labelledby="ai-heading" className={paneSection}>
      <PanelHeader
        id="ai-heading"
        icon={Sparkles}
        tone="var(--topic-gaming)"
        title="AI assistant"
        description={
          state?.limit
            ? `${state.used ?? 0} of ${state.limit} drafts used today`
            : "Drafts with Gemini — you review and edit"
        }
      />
      <input type="hidden" name="sourceName" value={source.name ?? ""} />
      <input type="hidden" name="sourceUrl" value={source.url ?? ""} />

      {!draft ? (
        <>
          {source.url ? (
            <button
              type="submit"
              formAction={runAs("source")}
              disabled={pending}
              className="text-background h-11 rounded-xl bg-[var(--topic-gaming)] px-4 text-sm font-semibold transition hover:brightness-95 disabled:opacity-60"
            >
              {pending ? "Writing…" : `Write a story from ${source.name ?? "the source"}`}
            </button>
          ) : null}
          <div className="flex flex-col gap-2">
            <label htmlFor="brief" className="text-sm font-semibold">
              {source.url ? "Or describe a different angle" : "What should the story cover?"}
            </label>
            <textarea
              id="brief"
              name="brief"
              rows={3}
              maxLength={2000}
              placeholder="e.g. An explainer on how the RBI repo rate affects home-loan EMIs, for first-time buyers"
              className={field}
            />
            <button
              type="submit"
              formAction={runAs("brief")}
              disabled={pending}
              className={cn(
                "h-11 rounded-xl border px-4 text-sm font-semibold transition disabled:opacity-60",
                "border-[color-mix(in_srgb,var(--topic-gaming)_45%,transparent)] text-[var(--topic-gaming)] hover:bg-[color-mix(in_srgb,var(--topic-gaming)_10%,transparent)]",
              )}
            >
              {pending ? "Writing… (10–30 s)" : "Draft from brief"}
            </button>
          </div>
        </>
      ) : (
        <div className="flex flex-col gap-3">
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1 text-sm font-semibold">Pick a headline</legend>
            {draft.headlines.map((h, i) => (
              <label
                key={h}
                className={cn(
                  "relative flex cursor-pointer gap-2 rounded-xl border px-3 py-2 text-sm transition has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-[var(--accent)]",
                  i === headlineIndex
                    ? "border-[var(--topic-gaming)] bg-[color-mix(in_srgb,var(--topic-gaming)_10%,transparent)]"
                    : "border-border",
                )}
              >
                <input
                  type="radio"
                  name="aiHeadline"
                  checked={i === headlineIndex}
                  onChange={() => setHeadlineIndex(i)}
                  className="sr-only"
                />
                {h}
              </label>
            ))}
          </fieldset>
          <p className="text-muted text-sm">{draft.standfirst}</p>
          <p className="text-muted text-xs">
            About {words} words · {draft.tags.length} tags · SEO title and description included
          </p>
          {confirmReplace ? (
            <p role="alert" className="text-sm text-[var(--topic-movies-tv)]">
              This replaces the story text you&apos;ve written. Click again to confirm.
            </p>
          ) : null}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={apply}
              className="text-background h-10 rounded-xl bg-[var(--topic-gaming)] text-sm font-semibold hover:brightness-95"
            >
              {confirmReplace ? "Replace text" : "Use this draft"}
            </button>
            <button
              type="button"
              onClick={() => {
                setDismissed(state);
                setConfirmReplace(false);
              }}
              className="border-border hover:bg-surface-2 h-10 rounded-xl border text-sm font-semibold"
            >
              Discard
            </button>
          </div>
        </div>
      )}

      <p
        role="status"
        aria-live="polite"
        className={cn("text-xs", state && !state.ok ? "text-[var(--topic-news)]" : "text-muted")}
      >
        {pending ? "Gemini is writing your draft…" : state?.message}
      </p>
    </section>
  );
}

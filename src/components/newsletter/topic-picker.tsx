import { categories, topicColor } from "@/lib/categories";

/** Topic checkboxes. Nothing ticked (or everything) means every topic. */
export function TopicPicker({ selected }: { selected?: string[] }) {
  const all = !selected || selected.length === 0;
  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-2.5 text-sm font-semibold">Topics</legend>
      <div className="flex flex-wrap gap-2">
        {categories.map((c) => (
          <label
            key={c.slug}
            className="border-border has-[:checked]:border-foreground has-[:checked]:bg-surface-2 flex h-10 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-sm select-none"
          >
            <input
              type="checkbox"
              name="topics"
              value={c.slug}
              defaultChecked={all || selected.includes(c.slug)}
              className="accent-[var(--accent)]"
            />
            <span
              aria-hidden
              className="size-2 rounded-full"
              style={{ backgroundColor: topicColor(c.slug) }}
            />
            {c.name}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function FrequencyPicker({
  value = "weekly",
  tone = "default",
}: {
  value?: "daily" | "weekly";
  tone?: "default" | "accent";
}) {
  const options = [
    { value: "weekly", label: "Weekly", hint: "Sunday mornings" },
    { value: "daily", label: "Daily", hint: "Every morning" },
  ];
  return (
    <fieldset className="flex flex-col gap-2.5">
      <legend className="mb-2.5 text-sm font-semibold">How often</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className={
              tone === "accent"
                ? "has-[:checked]:bg-accent-foreground has-[:checked]:text-accent flex h-10 cursor-pointer items-center gap-2 rounded-full border border-current/30 px-3.5 text-sm select-none"
                : "border-border has-[:checked]:border-foreground has-[:checked]:bg-surface-2 flex h-10 cursor-pointer items-center gap-2 rounded-full border px-3.5 text-sm select-none"
            }
          >
            <input
              type="radio"
              name="frequency"
              value={o.value}
              defaultChecked={value === o.value}
              className="sr-only"
            />
            <span className="font-semibold">{o.label}</span>
            <span className="opacity-70">{o.hint}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

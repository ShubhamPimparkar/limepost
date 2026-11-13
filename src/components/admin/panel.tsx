import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/** Section heading used in the editor: a small tinted icon, title and an optional helper line. */
export function PanelHeader({
  icon: Icon,
  tone,
  title,
  description,
  id,
}: {
  icon: LucideIcon;
  tone: string;
  title: string;
  description?: ReactNode;
  id?: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span
        aria-hidden
        className="grid size-8 shrink-0 place-items-center rounded-lg"
        style={{ color: tone, backgroundColor: `color-mix(in srgb, ${tone} 15%, transparent)` }}
      >
        <Icon className="size-4" />
      </span>
      <div className="min-w-0">
        <h2 id={id} className="font-display text-base leading-tight font-semibold">
          {title}
        </h2>
        {description ? <p className="text-muted text-xs">{description}</p> : null}
      </div>
    </div>
  );
}

/** A section of the settings pane. `shrink-0` keeps it from being squashed by the scrolling column. */
export const paneSection =
  "flex shrink-0 flex-col gap-4 border-b border-border px-5 py-5 last:border-b-0";

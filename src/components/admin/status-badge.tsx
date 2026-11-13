import { statusLabels, type PostStatus } from "@/lib/admin/workflow";

const colours: Record<PostStatus, string> = {
  draft: "var(--muted)",
  in_review: "var(--topic-movies-tv)",
  scheduled: "var(--topic-tech)",
  published: "var(--topic-sports)",
  archived: "var(--muted)",
};

export function StatusBadge({ status }: { status: PostStatus }) {
  const colour = colours[status];
  return (
    <span
      className="inline-flex items-center rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap"
      style={{ color: colour, backgroundColor: `color-mix(in srgb, ${colour} 16%, transparent)` }}
    >
      {statusLabels[status]}
    </span>
  );
}

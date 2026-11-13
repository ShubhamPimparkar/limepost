import Link from "next/link";
import { redirect } from "next/navigation";
import { listModerationComments, type ModerationTab } from "@/lib/admin/comments";
import { requireStaff } from "@/lib/admin/queries";
import { isEditorRole } from "@/lib/auth/roles";
import { formatRelative } from "@/lib/format";
import { cn } from "@/lib/utils";
import { moderateComment } from "./actions";

export const metadata = { title: "Comments" };

const tabs: { id: ModerationTab; label: string; empty: string }[] = [
  { id: "held", label: "Held", empty: "No comments are waiting. Nice." },
  { id: "reported", label: "Reported", empty: "No reported comments." },
  { id: "recent", label: "All recent", empty: "No comments yet." },
  { id: "hidden", label: "Hidden", empty: "Nothing hidden." },
];

const reasons: Record<string, string> = {
  links: "Held: several links",
  reports: "Held: reported by readers",
  moderator: "Hidden by a moderator",
};

type Props = { searchParams: Promise<{ tab?: string }> };

export default async function CommentsPage({ searchParams }: Props) {
  const viewer = await requireStaff("/admin/comments");
  if (!isEditorRole(viewer.profile.role)) redirect("/admin");
  const requested = (await searchParams).tab;
  const tab = tabs.find((t) => t.id === requested) ?? tabs[0]!;
  const rows = await listModerationComments(tab.id);

  const button =
    "border-border hover:bg-surface-2 h-9 rounded-full border px-3.5 text-xs font-semibold";

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="font-display text-3xl font-bold">Comments</h1>
        <p className="text-muted mt-1 text-sm">
          Comments go live straight away, except ones with several links or three reports, which
          wait here.
        </p>
      </div>

      <nav aria-label="Comment filters" className="flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={`/admin/comments?tab=${t.id}`}
            aria-current={t.id === tab.id ? "page" : undefined}
            className={cn(
              "flex h-10 items-center rounded-full px-4 text-sm font-semibold",
              t.id === tab.id
                ? "bg-foreground text-background"
                : "border-border hover:bg-surface-2 border",
            )}
          >
            {t.label}
          </Link>
        ))}
      </nav>

      <section className="border-border bg-surface rounded-[var(--radius-card)] border p-5">
        {rows.length === 0 ? (
          <p className="text-muted py-10 text-center">{tab.empty}</p>
        ) : (
          <ul className="flex flex-col">
            {rows.map((c) => (
              <li
                key={c.id}
                className="border-border flex flex-col gap-2 border-t py-4 first:border-t-0 first:pt-0"
              >
                <p className="text-muted text-xs">
                  <span className="text-foreground font-semibold">{c.authorName}</span> @
                  {c.authorUsername} · {formatRelative(c.createdAt)} ·{" "}
                  {c.isReply ? "reply on" : "on"}{" "}
                  <Link
                    href={`${c.postPath}#comments`}
                    className="text-foreground hover:underline"
                    target="_blank"
                  >
                    {c.postTitle}
                  </Link>
                </p>
                <p className="leading-relaxed break-words whitespace-pre-line">{c.body}</p>
                <div className="flex flex-wrap items-center gap-2">
                  {c.status !== "published" && c.heldReason && reasons[c.heldReason] ? (
                    <span className="rounded-full bg-[color-mix(in_srgb,var(--topic-movies-tv)_15%,transparent)] px-2.5 py-1 text-xs font-semibold text-[var(--topic-movies-tv)]">
                      {reasons[c.heldReason]}
                    </span>
                  ) : null}
                  {c.reportCount > 0 ? (
                    <span className="rounded-full bg-[color-mix(in_srgb,var(--topic-news)_15%,transparent)] px-2.5 py-1 text-xs font-semibold text-[var(--topic-news)]">
                      {c.reportCount} {c.reportCount === 1 ? "report" : "reports"}
                    </span>
                  ) : null}
                  <form action={moderateComment} className="ml-auto flex flex-wrap gap-2">
                    <input type="hidden" name="id" value={c.id} />
                    {c.status !== "published" ? (
                      <button
                        name="action"
                        value="publish"
                        className={cn(
                          button,
                          "bg-accent text-accent-foreground border-transparent",
                        )}
                      >
                        Publish
                      </button>
                    ) : tab.id === "reported" ? (
                      <button name="action" value="clear" className={button}>
                        Keep it up
                      </button>
                    ) : null}
                    {c.status !== "hidden" ? (
                      <button name="action" value="hide" className={button}>
                        Hide
                      </button>
                    ) : null}
                    <button
                      name="action"
                      value="delete"
                      className={cn(button, "text-[var(--topic-news)]")}
                    >
                      Delete
                    </button>
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

import { ExternalLink, Inbox } from "lucide-react";
import Link from "next/link";
import { promoteWithAi } from "@/app/admin/ai/actions";
import { dismissItem, promoteItem, restoreItem } from "@/app/admin/news/actions";
import { FetchNowButton } from "@/components/admin/news/fetch-now-button";
import { SubmitButton } from "@/components/admin/submit-button";
import { requireStaff } from "@/lib/admin/queries";
import { isAiConfigured } from "@/lib/ai/gemini";
import { isEditorRole } from "@/lib/auth/roles";
import { categories, getCategory, topicColor } from "@/lib/categories";
import { formatRelative } from "@/lib/format";
import { countNewByTopic, listInbox, type InboxStatus } from "@/lib/news/queries";
import { cn } from "@/lib/utils";

export const metadata = { title: "News inbox" };

const PAGE_SIZE = 30;
const STATUSES: { value: InboxStatus; label: string }[] = [
  { value: "new", label: "New" },
  { value: "promoted", label: "Promoted" },
  { value: "dismissed", label: "Dismissed" },
];

type Props = {
  searchParams: Promise<{
    topic?: string;
    status?: string;
    page?: string;
    error?: string;
    detail?: string;
  }>;
};

export default async function InboxPage({ searchParams }: Props) {
  const viewer = await requireStaff("/admin/inbox");
  const params = await searchParams;
  const topic = getCategory(params.topic ?? "") ? params.topic : undefined;
  const status = (STATUSES.find((s) => s.value === params.status)?.value ?? "new") as InboxStatus;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const editor = isEditorRole(viewer.profile.role);
  const ai = isAiConfigured();

  const [{ items, total }, counts] = await Promise.all([
    listInbox({ status, topic, page, pageSize: PAGE_SIZE }),
    countNewByTopic(),
  ]);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const href = (next: { topic?: string | null; status?: string; page?: number }) => {
    const sp = new URLSearchParams();
    const t = next.topic === null ? undefined : (next.topic ?? topic);
    const s = next.status ?? status;
    if (t) sp.set("topic", t);
    if (s !== "new") sp.set("status", s);
    if (next.page && next.page > 1) sp.set("page", String(next.page));
    const q = sp.toString();
    return `/admin/inbox${q ? `?${q}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">News inbox</h1>
          <p className="text-muted mt-1 text-sm">
            {counts.total} new {counts.total === 1 ? "story" : "stories"} from your RSS sources.
            Promote one to start a draft with the source credited.
          </p>
        </div>
        {editor ? (
          <div className="flex flex-col items-end gap-2">
            <FetchNowButton />
            <Link href="/admin/sources" className="text-accent-ink text-sm hover:underline">
              Manage sources
            </Link>
          </div>
        ) : null}
      </div>

      {params.error ? (
        <p role="alert" className="bg-surface-2 rounded-xl p-3 text-sm">
          {params.error === "ai"
            ? `The AI draft didn't work: ${params.detail ?? "unknown error"}`
            : params.error === "ai-limit"
              ? "You've used today's AI drafts. The limit resets at midnight."
              : params.error === "ai-off"
                ? "AI drafting is off. Add GEMINI_API_KEY to .env.local and restart the dev server."
                : params.error === "promote"
                  ? "Couldn't create a draft from that story. Try again."
                  : "That story no longer exists."}
        </p>
      ) : null}

      {/* Topic tabs, with new-item counts */}
      <nav aria-label="Topics" className="flex flex-wrap gap-2">
        <Link
          href={href({ topic: null, page: 1 })}
          aria-current={!topic ? "page" : undefined}
          className={cn(
            "flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-semibold",
            !topic
              ? "border-foreground bg-foreground text-background"
              : "border-border hover:bg-surface-2",
          )}
        >
          All <span className="text-xs opacity-70">{counts.total}</span>
        </Link>
        {categories.map((c) => {
          const active = topic === c.slug;
          const colour = topicColor(c.slug);
          return (
            <Link
              key={c.slug}
              href={href({ topic: c.slug, page: 1 })}
              aria-current={active ? "page" : undefined}
              className="flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-semibold"
              style={
                active
                  ? { backgroundColor: colour, borderColor: colour, color: "var(--background)" }
                  : { borderColor: "var(--border)" }
              }
            >
              {active ? null : (
                <span
                  aria-hidden
                  className="size-2 rounded-full"
                  style={{ backgroundColor: colour }}
                />
              )}
              {c.name}
              <span className="text-xs opacity-70">{counts.byTopic[c.slug] ?? 0}</span>
            </Link>
          );
        })}
      </nav>

      <nav aria-label="Status" className="border-border flex gap-1 border-b">
        {STATUSES.map((s) => (
          <Link
            key={s.value}
            href={href({ status: s.value, page: 1 })}
            aria-current={status === s.value ? "page" : undefined}
            className={cn(
              "-mb-px border-b-2 px-4 py-2.5 text-sm font-semibold",
              status === s.value
                ? "text-foreground border-[var(--accent)]"
                : "text-muted hover:text-foreground border-transparent",
            )}
          >
            {s.label}
          </Link>
        ))}
      </nav>

      {items.length === 0 ? (
        <div className="border-border-strong flex flex-col items-center gap-3 rounded-[var(--radius-card)] border border-dashed py-16 text-center">
          <Inbox aria-hidden className="text-muted size-8" />
          <p className="font-semibold">
            {status === "new"
              ? "No new stories here"
              : status === "promoted"
                ? "Nothing promoted yet"
                : "Nothing dismissed"}
          </p>
          {status === "new" && editor ? (
            <p className="text-muted text-sm">Use “Fetch now” to check your sources.</p>
          ) : null}
        </div>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((item) => {
            const colour = topicColor(item.categorySlug);
            return (
              <li
                key={item.id}
                className="border-border bg-surface flex flex-col gap-4 rounded-[var(--radius-card)] border p-4 sm:flex-row sm:items-start"
              >
                {item.imageUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element -- third-party feed images, any host
                  <img
                    src={item.imageUrl}
                    alt=""
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    className="bg-surface-2 aspect-video w-full shrink-0 rounded-xl object-cover sm:w-44"
                  />
                ) : (
                  <div
                    aria-hidden
                    className="hidden aspect-video w-44 shrink-0 rounded-xl sm:block"
                    style={{ backgroundColor: `color-mix(in srgb, ${colour} 15%, transparent)` }}
                  />
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-1.5">
                  <p className="text-muted flex flex-wrap items-center gap-x-2 text-xs">
                    <span className="font-semibold uppercase" style={{ color: colour }}>
                      {getCategory(item.categorySlug)?.name}
                    </span>
                    <span aria-hidden>·</span>
                    <span className="text-foreground font-semibold">{item.sourceName}</span>
                    <span aria-hidden>·</span>
                    <time dateTime={item.publishedAt}>{formatRelative(item.publishedAt)}</time>
                  </p>
                  <a
                    href={item.url}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    className="group font-display flex items-start gap-1.5 text-lg leading-snug font-semibold hover:underline"
                  >
                    {item.title}
                    <ExternalLink
                      aria-hidden
                      className="text-muted group-hover:text-foreground mt-1 size-3.5 shrink-0"
                    />
                    <span className="sr-only">(opens the original in a new tab)</span>
                  </a>
                  {item.summary ? (
                    <p className="text-muted line-clamp-2 text-sm leading-relaxed">
                      {item.summary}
                    </p>
                  ) : null}
                </div>
                <div className="flex shrink-0 gap-2 sm:flex-col">
                  {item.status === "new" ? (
                    <>
                      {ai ? (
                        <form action={promoteWithAi}>
                          <input type="hidden" name="id" value={item.id} />
                          <SubmitButton
                            pendingLabel="Writing… (up to a minute)"
                            className="text-background h-10 w-full rounded-xl bg-[var(--topic-gaming)] px-4 text-sm font-semibold whitespace-nowrap hover:brightness-95"
                          >
                            Draft with AI
                          </SubmitButton>
                        </form>
                      ) : null}
                      <form action={promoteItem}>
                        <input type="hidden" name="id" value={item.id} />
                        <SubmitButton
                          pendingLabel="Creating…"
                          className={
                            ai
                              ? "border-border hover:bg-surface-2 h-10 w-full rounded-xl border px-4 text-sm font-semibold whitespace-nowrap"
                              : "bg-accent text-accent-foreground h-10 w-full rounded-xl px-4 text-sm font-semibold whitespace-nowrap hover:brightness-95"
                          }
                        >
                          Promote to draft
                        </SubmitButton>
                      </form>
                      <form action={dismissItem}>
                        <input type="hidden" name="id" value={item.id} />
                        <button className="border-border text-muted hover:bg-surface-2 hover:text-foreground h-10 w-full rounded-xl border px-4 text-sm font-semibold">
                          Dismiss
                        </button>
                      </form>
                    </>
                  ) : item.status === "promoted" && item.postId ? (
                    <Link
                      href={`/admin/posts/${item.postId}`}
                      className="border-border hover:bg-surface-2 flex h-10 items-center rounded-xl border px-4 text-sm font-semibold"
                    >
                      Open draft
                    </Link>
                  ) : item.status === "dismissed" ? (
                    <form action={restoreItem}>
                      <input type="hidden" name="id" value={item.id} />
                      <button className="border-border hover:bg-surface-2 h-10 rounded-xl border px-4 text-sm font-semibold">
                        Restore
                      </button>
                    </form>
                  ) : null}
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {totalPages > 1 ? (
        <nav aria-label="Pagination" className="flex items-center justify-between text-sm">
          <span className="text-muted">
            Page {page} of {totalPages}
          </span>
          <span className="flex gap-2">
            {page > 1 ? (
              <Link
                href={href({ page: page - 1 })}
                className="border-border rounded-full border px-4 py-2"
              >
                Previous
              </Link>
            ) : null}
            {page < totalPages ? (
              <Link
                href={href({ page: page + 1 })}
                className="border-border rounded-full border px-4 py-2"
              >
                Next
              </Link>
            ) : null}
          </span>
        </nav>
      ) : null}
    </div>
  );
}

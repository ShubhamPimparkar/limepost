import Link from "next/link";
import { PostsTable } from "@/components/admin/posts-table";
import { topReadPosts } from "@/lib/admin/comments";
import { countByStatus, listAdminPosts, requireStaff } from "@/lib/admin/queries";
import { formatReads } from "@/lib/format";
import { statusLabels, type PostStatus } from "@/lib/admin/workflow";
import { isEditorRole } from "@/lib/auth/roles";

export const metadata = { title: "Dashboard" };

export default async function DashboardPage() {
  const viewer = await requireStaff();
  const editor = isEditorRole(viewer.profile.role);
  const authorId = editor ? undefined : viewer.profile.id;

  const [counts, review, recent, mostRead] = await Promise.all([
    countByStatus(authorId),
    editor ? listAdminPosts({ status: "in_review", pageSize: 5 }) : Promise.resolve(null),
    listAdminPosts({ authorId, pageSize: 8 }),
    topReadPosts(7, 5),
  ]);

  const tiles: PostStatus[] = ["draft", "in_review", "scheduled", "published"];

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">
            Hello, {viewer.profile.displayName.split(" ")[0]}
          </h1>
          <p className="text-muted mt-1 text-sm">
            {editor ? "Everything in the newsroom." : "Your stories."}
          </p>
        </div>
        <Link
          href="/admin/posts/new"
          className="bg-accent text-accent-foreground flex h-11 items-center rounded-xl px-5 text-sm font-semibold"
        >
          New post
        </Link>
      </div>

      <ul className="grid grid-cols-[repeat(auto-fill,minmax(170px,1fr))] gap-4">
        {tiles.map((status) => (
          <li key={status}>
            <Link
              href={`/admin/posts?status=${status}`}
              className="border-border bg-surface hover:border-border-strong flex flex-col gap-1.5 rounded-[var(--radius-card)] border p-5"
            >
              <span className="text-muted text-sm">{statusLabels[status]}</span>
              <span className="font-display text-4xl font-bold">{counts[status]}</span>
            </Link>
          </li>
        ))}
      </ul>

      <section
        aria-labelledby="most-read"
        className="border-border bg-surface rounded-[var(--radius-card)] border p-5"
      >
        <h2 id="most-read" className="font-display mb-3 text-xl font-semibold">
          Most read this week
        </h2>
        {mostRead.length === 0 ? (
          <p className="text-muted text-sm">
            No reads counted yet. Reads are counted when someone stays on a story for a few seconds.
          </p>
        ) : (
          <ol className="flex flex-col">
            {mostRead.map((p, i) => (
              <li
                key={p.id}
                className="border-border flex items-center gap-4 border-t py-3 first:border-t-0"
              >
                <span className="font-display text-muted w-6 text-lg font-bold">{i + 1}</span>
                <a
                  href={p.path}
                  target="_blank"
                  className="min-w-0 flex-1 truncate font-semibold hover:underline"
                >
                  {p.title}
                </a>
                <span className="text-muted shrink-0 text-sm tabular-nums">
                  {formatReads(p.reads)}
                </span>
              </li>
            ))}
          </ol>
        )}
      </section>

      {review ? (
        <section
          aria-labelledby="queue"
          className="border-border bg-surface rounded-[var(--radius-card)] border p-5"
        >
          <div className="mb-2 flex items-center justify-between">
            <h2 id="queue" className="font-display text-xl font-semibold">
              Waiting for review
            </h2>
            <Link href="/admin/review" className="text-accent-ink text-sm hover:underline">
              View all
            </Link>
          </div>
          <PostsTable rows={review.rows} empty="Nothing waiting. Nice." />
        </section>
      ) : null}

      <section
        aria-labelledby="recent"
        className="border-border bg-surface rounded-[var(--radius-card)] border p-5"
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 id="recent" className="font-display text-xl font-semibold">
            Recently edited
          </h2>
          <Link href="/admin/posts" className="text-accent-ink text-sm hover:underline">
            All posts
          </Link>
        </div>
        <PostsTable rows={recent.rows} empty="No posts yet. Start one with “New post”." />
      </section>
    </div>
  );
}

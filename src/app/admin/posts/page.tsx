import Link from "next/link";
import { PostsTable } from "@/components/admin/posts-table";
import { listAdminPosts, requireStaff } from "@/lib/admin/queries";
import { statusLabels, type PostStatus } from "@/lib/admin/workflow";
import { isEditorRole } from "@/lib/auth/roles";
import { cn } from "@/lib/utils";

export const metadata = { title: "Posts" };

const STATUSES = Object.keys(statusLabels) as PostStatus[];
const PAGE_SIZE = 25;

type Props = {
  searchParams: Promise<{ status?: string; q?: string; page?: string; deleted?: string }>;
};

export default async function PostsPage({ searchParams }: Props) {
  const viewer = await requireStaff("/admin/posts");
  const params = await searchParams;
  const status = STATUSES.includes(params.status as PostStatus)
    ? (params.status as PostStatus)
    : undefined;
  const q = params.q?.trim().slice(0, 100) || undefined;
  const page = Math.max(1, Number.parseInt(params.page ?? "1", 10) || 1);
  const editor = isEditorRole(viewer.profile.role);

  const { rows, total } = await listAdminPosts({
    status,
    query: q,
    page,
    pageSize: PAGE_SIZE,
    authorId: editor ? undefined : viewer.profile.id,
  });
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const href = (next: { status?: string; page?: number }) => {
    const sp = new URLSearchParams();
    const s = "status" in next ? next.status : status;
    if (s) sp.set("status", s);
    if (q) sp.set("q", q);
    if (next.page && next.page > 1) sp.set("page", String(next.page));
    const query = sp.toString();
    return `/admin/posts${query ? `?${query}` : ""}`;
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="font-display text-3xl font-bold">{editor ? "All posts" : "My posts"}</h1>
        <Link
          href="/admin/posts/new"
          className="bg-accent text-accent-foreground flex h-11 items-center rounded-xl px-5 text-sm font-semibold"
        >
          New post
        </Link>
      </div>

      {params.deleted ? (
        <p role="status" className="bg-surface-2 rounded-xl p-3 text-sm">
          Post deleted.
        </p>
      ) : null}

      <div className="flex flex-wrap items-center gap-3">
        <nav aria-label="Filter by status" className="flex flex-wrap gap-2">
          {[undefined, ...STATUSES].map((s) => (
            <Link
              key={s ?? "all"}
              href={href({ status: s })}
              aria-current={s === status ? "page" : undefined}
              className={cn(
                "border-border flex h-10 items-center rounded-full border px-4 text-sm",
                s === status && "border-foreground bg-foreground text-background font-semibold",
              )}
            >
              {s ? statusLabels[s] : "All"}
            </Link>
          ))}
        </nav>
        <form action="/admin/posts" className="ml-auto flex gap-2" role="search">
          {status ? <input type="hidden" name="status" value={status} /> : null}
          <label htmlFor="q" className="sr-only">
            Search titles
          </label>
          <input
            id="q"
            name="q"
            defaultValue={q}
            placeholder="Search titles"
            className="border-border bg-surface focus:border-border-strong h-10 w-56 rounded-full border px-4 text-sm outline-none"
          />
        </form>
      </div>

      <section className="border-border bg-surface rounded-[var(--radius-card)] border p-5">
        <PostsTable rows={rows} empty="No posts match." />
      </section>

      {totalPages > 1 ? (
        <nav aria-label="Pagination" className="flex items-center justify-between text-sm">
          <span className="text-muted">
            Page {page} of {totalPages} · {total} posts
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

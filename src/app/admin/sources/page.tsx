import { CircleAlert, CircleCheck, CircleDashed, Rss } from "lucide-react";
import { redirect } from "next/navigation";
import { deleteSource, toggleSource } from "@/app/admin/news/actions";
import { AddSourceForm } from "@/components/admin/news/add-source-form";
import { FetchNowButton } from "@/components/admin/news/fetch-now-button";
import { requireStaff } from "@/lib/admin/queries";
import { isEditorRole } from "@/lib/auth/roles";
import { categories, getCategory, topicColor } from "@/lib/categories";
import { formatRelative } from "@/lib/format";
import { listSources, type SourceListRow } from "@/lib/news/queries";

export const metadata = { title: "News sources" };

function Health({ source }: { source: SourceListRow }) {
  if (!source.lastFetchedAt) {
    return (
      <span className="text-muted flex items-center gap-1.5">
        <CircleDashed aria-hidden className="size-4" /> Not fetched yet
      </span>
    );
  }
  if (source.lastStatus === "error") {
    return (
      <span className="flex items-start gap-1.5 text-[var(--topic-news)]">
        <CircleAlert aria-hidden className="mt-0.5 size-4 shrink-0" />
        <span>
          {source.lastError ?? "Failed"}{" "}
          <span className="text-muted">· {formatRelative(source.lastFetchedAt)}</span>
        </span>
      </span>
    );
  }
  return (
    <span className="flex items-center gap-1.5 text-[var(--topic-sports)]">
      <CircleCheck aria-hidden className="size-4" />
      <span>
        {source.lastStatus === "not-modified" ? "No changes" : `${source.lastItemCount ?? 0} new`}{" "}
        <span className="text-muted">· {formatRelative(source.lastFetchedAt)}</span>
      </span>
    </span>
  );
}

export default async function SourcesPage() {
  const viewer = await requireStaff("/admin/sources");
  if (!isEditorRole(viewer.profile.role)) redirect("/admin/inbox");
  const sources = await listSources();
  const active = sources.filter((s) => s.active).length;
  const failing = sources.filter((s) => s.active && s.lastStatus === "error").length;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-bold">News sources</h1>
          <p className="text-muted mt-1 text-sm">
            {active} active of {sources.length}
            {failing ? ` · ${failing} failing` : ""}. Only headlines, short summaries and links are
            stored — never full articles.
          </p>
        </div>
        <FetchNowButton />
      </div>

      <section
        aria-labelledby="add-heading"
        className="border-border bg-surface rounded-[var(--radius-card)] border p-5"
      >
        <h2
          id="add-heading"
          className="font-display mb-4 flex items-center gap-2 text-lg font-semibold"
        >
          <Rss aria-hidden className="size-5 text-[var(--topic-movies-tv)]" /> Add an RSS or Atom
          feed
        </h2>
        <AddSourceForm categories={categories.map((c) => ({ slug: c.slug, name: c.name }))} />
      </section>

      <section className="border-border bg-surface overflow-x-auto rounded-[var(--radius-card)] border">
        <table className="w-full min-w-[760px] text-sm">
          <thead>
            <tr className="text-muted text-left text-xs tracking-wide uppercase">
              <th scope="col" className="px-4 py-3 font-semibold">
                Source
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Topic
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                Last fetch
              </th>
              <th scope="col" className="px-4 py-3 font-semibold">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {sources.map((s) => (
              <tr
                key={s.id}
                className={
                  s.active ? "border-border border-t" : "border-border border-t opacity-55"
                }
              >
                <td className="px-4 py-3">
                  <span className="font-semibold">{s.name}</span>
                  <span
                    className="text-muted mt-0.5 block max-w-[320px] truncate text-xs"
                    title={s.feedUrl}
                  >
                    {s.feedUrl}
                  </span>
                </td>
                <td
                  className="px-4 py-3 text-xs font-semibold uppercase"
                  style={{ color: topicColor(s.categorySlug) }}
                >
                  {getCategory(s.categorySlug)?.name}
                </td>
                <td className="max-w-[280px] px-4 py-3">
                  <Health source={s} />
                </td>
                <td className="px-4 py-3">
                  <div className="flex items-center justify-end gap-2">
                    {s.active ? <FetchNowButton sourceId={s.id} compact /> : null}
                    <form action={toggleSource}>
                      <input type="hidden" name="id" value={s.id} />
                      <input type="hidden" name="active" value={String(!s.active)} />
                      <button className="border-border hover:bg-surface-2 h-9 rounded-xl border px-3 text-xs font-semibold">
                        {s.active ? "Pause" : "Resume"}
                      </button>
                    </form>
                    <form action={deleteSource}>
                      <input type="hidden" name="id" value={s.id} />
                      <button
                        aria-label={`Remove ${s.name}`}
                        className="h-9 rounded-xl px-3 text-xs font-semibold text-[var(--topic-news)] hover:bg-[color-mix(in_srgb,var(--topic-news)_10%,transparent)]"
                      >
                        Remove
                      </button>
                    </form>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </div>
  );
}

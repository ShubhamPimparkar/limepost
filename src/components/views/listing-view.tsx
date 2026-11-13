import type { ReactNode } from "react";
import { Breadcrumbs, type Crumb } from "@/components/breadcrumbs";
import { Pagination } from "@/components/pagination";
import { PostRow } from "@/components/posts/post-card";
import type { Paginated, PostSummary } from "@/lib/content";

type Props = {
  crumbs: Crumb[];
  eyebrow: string;
  title: string;
  intro?: ReactNode;
  page: Paginated<PostSummary>;
  basePath: string;
  empty: string;
};

/** Shared layout for tag and author archives. */
export function ListingView({ crumbs, eyebrow, title, intro, page, basePath, empty }: Props) {
  return (
    <div className="mx-auto max-w-4xl px-4 pt-10 sm:px-6">
      <Breadcrumbs items={crumbs} className="text-muted" />
      <header className="border-border mt-4 border-b pb-5">
        <p className="text-accent-ink text-sm font-semibold tracking-wide uppercase">{eyebrow}</p>
        <h1 className="font-display mt-1 text-3xl font-bold tracking-tight sm:text-4xl">{title}</h1>
        {intro}
        <p className="text-muted mt-3 text-sm">
          {page.total} {page.total === 1 ? "story" : "stories"}
          {page.page > 1 ? ` · page ${page.page} of ${page.totalPages}` : ""}
        </p>
      </header>
      {page.items.length === 0 ? <p className="text-muted py-16 text-lg">{empty}</p> : null}
      {page.items.map((post) => (
        <PostRow key={post.id} post={post} />
      ))}
      <Pagination page={page.page} totalPages={page.totalPages} basePath={basePath} />
    </div>
  );
}

import Link from "next/link";
import type { PostSummary } from "@/lib/content";
import { CategoryLabel } from "./category-label";

export function TrendingList({ posts }: { posts: PostSummary[] }) {
  return (
    <section
      aria-labelledby="trending-heading"
      className="border-border bg-surface flex flex-col rounded-[var(--radius-hero)] border p-6"
    >
      <h2 id="trending-heading" className="font-display mb-2 text-xl font-semibold">
        Trending now
      </h2>
      <ol>
        {posts.map((post, i) => (
          <li
            key={post.id}
            className="group border-border relative flex gap-4 border-b py-4 last:border-0"
          >
            <span
              aria-hidden
              className="font-display text-accent-ink w-8 text-3xl leading-none font-bold"
            >
              {i + 1}
            </span>
            <div className="flex flex-col gap-1.5">
              <CategoryLabel slug={post.categorySlug} />
              <Link
                href={`/${post.categorySlug}/${post.slug}`}
                className="leading-snug font-semibold group-hover:underline after:absolute after:inset-0"
              >
                {post.title}
              </Link>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

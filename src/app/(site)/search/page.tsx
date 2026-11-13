import type { Metadata } from "next";
import { Search } from "lucide-react";
import { PostRow } from "@/components/posts/post-card";
import { content } from "@/lib/content";

export const metadata: Metadata = {
  title: "Search",
  description: "Search every Limepost story.",
  // Search result pages are thin and endless: keep them out of the index.
  robots: { index: false, follow: true },
};

type Props = { searchParams: Promise<{ q?: string | string[] }> };

export default async function SearchPage({ searchParams }: Props) {
  const raw = (await searchParams).q;
  const q = (Array.isArray(raw) ? raw[0] : raw)?.trim().slice(0, 100) ?? "";
  const results = q ? await content.searchPosts(q, 24) : [];

  return (
    <div className="mx-auto max-w-4xl px-4 pt-10 sm:px-6">
      <h1 className="font-display text-5xl font-bold tracking-tight">Search</h1>

      <form action="/search" method="get" role="search" className="mt-6 flex gap-3">
        <label htmlFor="q" className="sr-only">
          Search stories
        </label>
        <div className="border-border bg-surface focus-within:border-border-strong flex h-14 flex-1 items-center gap-3 rounded-full border px-5">
          <Search aria-hidden className="text-muted size-5" />
          <input
            id="q"
            name="q"
            type="search"
            defaultValue={q}
            placeholder="Try “cricket”, “passkeys” or “monsoon”"
            className="placeholder:text-muted h-full w-full bg-transparent text-lg outline-none"
          />
        </div>
        <button
          type="submit"
          className="bg-accent text-accent-foreground h-14 rounded-full px-7 font-semibold"
        >
          Search
        </button>
      </form>

      <div aria-live="polite" className="mt-8">
        {q ? (
          <p className="border-border text-muted border-b pb-4">
            {results.length === 0
              ? `No stories match “${q}”. Try a broader word.`
              : `${results.length} ${results.length === 1 ? "story" : "stories"} for “${q}”`}
          </p>
        ) : null}
        {results.map((post) => (
          <PostRow key={post.id} post={post} />
        ))}
      </div>
    </div>
  );
}

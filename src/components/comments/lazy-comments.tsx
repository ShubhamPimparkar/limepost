"use client";

import dynamic from "next/dynamic";

/**
 * Comments sit at the end of the article, so their code loads after the page is interactive
 * instead of with it: less JavaScript to parse before the story appears on slow phones.
 */
export const LazyComments = dynamic(() => import("./comments").then((m) => m.Comments), {
  ssr: false,
  loading: () => (
    <section id="comments" aria-label="Comments" className="border-border mt-12 border-t pt-10">
      <div className="bg-surface h-28 animate-pulse rounded-[var(--radius-card)]" />
    </section>
  ),
});

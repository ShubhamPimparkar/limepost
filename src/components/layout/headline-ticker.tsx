import { ExternalLink } from "lucide-react";
import Link from "next/link";
import { getCategory, topicColor } from "@/lib/categories";
import { content } from "@/lib/content";
import { postPath } from "@/lib/seo/url";
import { getPublicClient } from "@/lib/supabase/public";

const BREAKING_WINDOW_MS = 3 * 60 * 60 * 1000;
const OWN_POSTS = 3;
const WIRE_ITEMS = 10;

type Headline = {
  key: string;
  title: string;
  href: string;
  external: boolean;
  label: string;
  categorySlug: string;
  at: number;
};

type WireRow = {
  title: string;
  url: string;
  source_name: string;
  category_slug: string;
  published_at: string;
};

/** Fresh headlines from the newsroom's RSS sources (links go to the original outlet). */
async function wireHeadlines(): Promise<Headline[]> {
  try {
    const { data, error } = await getPublicClient().rpc("ticker_headlines", {
      p_limit: WIRE_ITEMS,
    });
    if (error || !Array.isArray(data)) return [];
    return (data as WireRow[])
      .filter((r) => /^https?:\/\//i.test(r.url))
      .map((r) => ({
        key: r.url,
        title: r.title,
        href: r.url,
        external: true,
        label: r.source_name.split(" — ")[0] ?? r.source_name,
        categorySlug: r.category_slug,
        at: Date.parse(r.published_at),
      }));
  } catch {
    return [];
  }
}

async function ownHeadlines(): Promise<Headline[]> {
  const posts = await content.getLatestPosts({ limit: OWN_POSTS }).catch(() => []);
  return posts.map((p) => ({
    key: p.id,
    title: p.title,
    href: postPath(p),
    external: false,
    label: getCategory(p.categorySlug)?.name ?? "News",
    categorySlug: p.categorySlug,
    at: Date.parse(p.publishedAt),
  }));
}

/** Limepost stories first and then every few items, wire headlines in between. */
function mix(own: Headline[], wire: Headline[]): Headline[] {
  const out: Headline[] = [];
  const ownQueue = [...own];
  wire.forEach((w, i) => {
    if (i % 4 === 0 && ownQueue.length) out.push(ownQueue.shift()!);
    out.push(w);
  });
  return [...out, ...ownQueue];
}

function isBreaking(items: Headline[]): boolean {
  const newest = Math.max(...items.map((h) => (Number.isFinite(h.at) ? h.at : 0)));
  return Date.now() - newest < BREAKING_WINDOW_MS;
}

/** A scrolling strip of the latest headlines, like a news-channel ticker. */
export async function HeadlineTicker() {
  const [own, wire] = await Promise.all([ownHeadlines(), wireHeadlines()]);
  const headlines = mix(own, wire);
  if (headlines.length < 2) return null;
  const breaking = isBreaking(headlines);

  const items = (copy: number) =>
    headlines.map((h) => (
      <li key={`${copy}-${h.key}`} className="flex shrink-0 items-center gap-2 pr-10">
        <span
          aria-hidden
          className="size-1.5 rounded-full"
          style={{ backgroundColor: topicColor(h.categorySlug) }}
        />
        <span className="text-muted text-xs font-semibold tracking-wide uppercase">
          {h.external ? h.label : `Limepost · ${h.label}`}
        </span>
        {h.external ? (
          <a
            href={h.href}
            target="_blank"
            rel="noopener noreferrer nofollow"
            tabIndex={copy === 0 ? undefined : -1}
            className="flex items-center gap-1 text-sm font-medium whitespace-nowrap hover:underline"
          >
            {h.title}
            <ExternalLink aria-hidden className="text-muted size-3" />
            <span className="sr-only">(opens {h.label} in a new tab)</span>
          </a>
        ) : (
          <Link
            href={h.href}
            tabIndex={copy === 0 ? undefined : -1}
            className="text-sm font-semibold whitespace-nowrap hover:underline"
          >
            {h.title}
          </Link>
        )}
      </li>
    ));

  return (
    <section aria-label="Latest headlines" className="border-border bg-surface border-b">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 sm:px-6">
        <span
          className={`flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold tracking-wider uppercase ${
            breaking ? "bg-red-600 text-white" : "bg-accent text-accent-foreground"
          }`}
        >
          <span aria-hidden className="ticker-dot size-1.5 rounded-full bg-current" />
          {breaking ? "Breaking" : "Latest"}
        </span>
        <div className="ticker-viewport relative min-w-0 flex-1 overflow-hidden py-2.5">
          <div
            className="ticker-track flex w-max"
            style={{ "--ticker-duration": `${headlines.length * 7}s` } as React.CSSProperties}
          >
            <ul className="flex">{items(0)}</ul>
            <ul className="ticker-copy flex" aria-hidden>
              {items(1)}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

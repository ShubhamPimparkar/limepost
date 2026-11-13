import { categories } from "@/lib/categories";
import { createClient } from "@/lib/supabase/server";

export type InboxStatus = "new" | "dismissed" | "promoted";

export type InboxItem = {
  id: string;
  title: string;
  summary: string;
  url: string;
  imageUrl: string | null;
  publishedAt: string;
  status: InboxStatus;
  postId: string | null;
  sourceName: string;
  categorySlug: string;
};

type RawItem = {
  id: string;
  title: string;
  summary: string;
  url: string;
  image_url: string | null;
  published_at: string;
  status: InboxStatus;
  post_id: string | null;
  news_sources: { name: string };
  categories: { slug: string };
};

export async function listInbox(options: {
  status: InboxStatus;
  topic?: string;
  page: number;
  pageSize: number;
}): Promise<{ items: InboxItem[]; total: number }> {
  const supabase = await createClient();
  let q = supabase
    .from("news_items")
    .select(
      "id, title, summary, url, image_url, published_at, status, post_id, news_sources!inner(name), categories!inner(slug)",
      { count: "exact" },
    )
    .eq("status", options.status);
  if (options.topic) q = q.eq("categories.slug", options.topic);
  const from = (options.page - 1) * options.pageSize;
  const { data, error, count } = await q
    .order("published_at", { ascending: false })
    .range(from, from + options.pageSize - 1);
  if (error) throw new Error(`listInbox: ${error.message}`);
  return {
    total: count ?? 0,
    items: (data as unknown as RawItem[]).map((r) => ({
      id: r.id,
      title: r.title,
      summary: r.summary,
      url: r.url,
      imageUrl: r.image_url,
      publishedAt: r.published_at,
      status: r.status,
      postId: r.post_id,
      sourceName: r.news_sources.name,
      categorySlug: r.categories.slug,
    })),
  };
}

/** New items per topic slug, plus the total, for the inbox tabs and the nav badge. */
export async function countNewByTopic(): Promise<{
  total: number;
  byTopic: Record<string, number>;
}> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("news_items")
    .select("categories!inner(slug)")
    .eq("status", "new")
    .limit(5000);
  if (error) return { total: 0, byTopic: {} };
  const byTopic: Record<string, number> = Object.fromEntries(categories.map((c) => [c.slug, 0]));
  for (const row of data as unknown as { categories: { slug: string } }[]) {
    byTopic[row.categories.slug] = (byTopic[row.categories.slug] ?? 0) + 1;
  }
  return { total: data.length, byTopic };
}

export type SourceListRow = {
  id: string;
  name: string;
  feedUrl: string;
  siteUrl: string | null;
  categorySlug: string;
  active: boolean;
  lastFetchedAt: string | null;
  lastStatus: string | null;
  lastError: string | null;
  lastItemCount: number | null;
};

export async function listSources(): Promise<SourceListRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("news_sources")
    .select(
      "id, name, feed_url, site_url, active, last_fetched_at, last_status, last_error, last_item_count, categories!inner(slug, sort_order)",
    )
    .order("name");
  if (error) throw new Error(`listSources: ${error.message}`);
  type Raw = {
    id: string;
    name: string;
    feed_url: string;
    site_url: string | null;
    active: boolean;
    last_fetched_at: string | null;
    last_status: string | null;
    last_error: string | null;
    last_item_count: number | null;
    categories: { slug: string; sort_order: number };
  };
  return (data as unknown as Raw[])
    .sort(
      (a, b) => a.categories.sort_order - b.categories.sort_order || a.name.localeCompare(b.name),
    )
    .map((r) => ({
      id: r.id,
      name: r.name,
      feedUrl: r.feed_url,
      siteUrl: r.site_url,
      categorySlug: r.categories.slug,
      active: r.active,
      lastFetchedAt: r.last_fetched_at,
      lastStatus: r.last_status,
      lastError: r.last_error,
      lastItemCount: r.last_item_count,
    }));
}

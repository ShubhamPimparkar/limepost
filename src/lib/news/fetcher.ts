import type { SupabaseClient } from "@supabase/supabase-js";
import { safeFetch } from "@/lib/net";
import { siteConfig } from "@/lib/site";
import { isAllowedFeedUrl, parseFeedXml, titleKey, type ParsedFeed } from "./parse";

const USER_AGENT = `LimepostBot/1.0 (+${siteConfig.url})`;
const TIMEOUT_MS = 12_000;
const MAX_BYTES = 3 * 1024 * 1024;
const MAX_ITEMS_PER_SOURCE = 40;
const MAX_AGE_DAYS = 2; // ignore older items in a feed
const KEEP_DAYS = 2; // delete un-promoted inbox items after this
const DUPLICATE_WINDOW_DAYS = 3; // same headline from two feeds within this window = one story

export type SourceRow = {
  id: string;
  name: string;
  feed_url: string;
  category_id: number;
  etag: string | null;
  last_modified: string | null;
};

export type SourceResult = {
  id: string;
  name: string;
  status: "ok" | "not-modified" | "error";
  added: number;
  error?: string;
};
export type FetchSummary = {
  sources: number;
  added: number;
  failed: number;
  results: SourceResult[];
  finishedAt: string;
};

type Download =
  | { kind: "ok"; xml: string; etag: string | null; lastModified: string | null }
  | { kind: "not-modified" };

/** Downloads a feed with conditional headers, a timeout and a size cap. */
export async function downloadFeed(
  url: string,
  cache?: { etag?: string | null; lastModified?: string | null },
): Promise<Download> {
  if (!isAllowedFeedUrl(url)) throw new Error("Feed URL must be a public http(s) address.");
  const headers: Record<string, string> = {
    "User-Agent": USER_AGENT,
    Accept:
      "application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.5",
  };
  if (cache?.etag) headers["If-None-Match"] = cache.etag;
  if (cache?.lastModified) headers["If-Modified-Since"] = cache.lastModified;

  const res = await safeFetch(url, {
    headers,
    signal: AbortSignal.timeout(TIMEOUT_MS),
    cache: "no-store",
  });
  if (res.status === 304) return { kind: "not-modified" };
  if (!res.ok) throw new Error(`The feed answered ${res.status} ${res.statusText || ""}`.trim());
  if (!isAllowedFeedUrl(res.url || url))
    throw new Error("The feed redirected to a private address.");

  const declared = Number(res.headers.get("content-length") ?? 0);
  if (declared > MAX_BYTES) throw new Error("The feed is larger than 3 MB.");
  const xml = await res.text();
  if (xml.length > MAX_BYTES) throw new Error("The feed is larger than 3 MB.");
  return {
    kind: "ok",
    xml,
    etag: res.headers.get("etag"),
    lastModified: res.headers.get("last-modified"),
  };
}

/** Download and parse in one go — used to validate a feed before it's added. */
export async function previewFeed(url: string): Promise<ParsedFeed> {
  const result = await downloadFeed(url);
  if (result.kind !== "ok") throw new Error("Unexpected empty response.");
  return parseFeedXml(result.xml, url);
}

async function fetchOne(db: SupabaseClient, source: SourceRow): Promise<SourceResult> {
  const base = { id: source.id, name: source.name };
  const now = new Date();
  try {
    const download = await downloadFeed(source.feed_url, {
      etag: source.etag,
      lastModified: source.last_modified,
    });
    if (download.kind === "not-modified") {
      await db
        .from("news_sources")
        .update({
          last_fetched_at: now.toISOString(),
          last_status: "not-modified",
          last_error: null,
          last_item_count: 0,
        })
        .eq("id", source.id);
      return { ...base, status: "not-modified", added: 0 };
    }

    const { entries } = parseFeedXml(download.xml, source.feed_url);
    const oldest = now.getTime() - MAX_AGE_DAYS * 864e5;
    const fresh = entries
      .filter((e) => !e.publishedAt || Date.parse(e.publishedAt) >= oldest)
      .slice(0, MAX_ITEMS_PER_SOURCE)
      .map((e) => ({ ...e, key: titleKey(e.title) }));

    let added = 0;
    if (fresh.length > 0) {
      // Skip URLs we already have, and headlines already seen recently from any source.
      const since = new Date(now.getTime() - DUPLICATE_WINDOW_DAYS * 864e5).toISOString();
      const [{ data: knownUrls }, { data: knownTitles }] = await Promise.all([
        db
          .from("news_items")
          .select("url")
          .in(
            "url",
            fresh.map((e) => e.url),
          ),
        db
          .from("news_items")
          .select("title_key")
          .in(
            "title_key",
            fresh.map((e) => e.key),
          )
          .gte("published_at", since),
      ]);
      const seenUrls = new Set(((knownUrls ?? []) as { url: string }[]).map((r) => r.url));
      const seenTitles = new Set(
        ((knownTitles ?? []) as { title_key: string }[]).map((r) => r.title_key),
      );

      const rows = [];
      for (const e of fresh) {
        if (seenUrls.has(e.url) || seenTitles.has(e.key)) continue;
        seenUrls.add(e.url);
        seenTitles.add(e.key);
        rows.push({
          source_id: source.id,
          category_id: source.category_id,
          url: e.url,
          title: e.title,
          title_key: e.key,
          summary: e.summary,
          image_url: e.imageUrl,
          published_at: e.publishedAt ?? now.toISOString(),
        });
      }
      if (rows.length > 0) {
        const { error, count } = await db
          .from("news_items")
          .upsert(rows, { onConflict: "url", ignoreDuplicates: true, count: "exact" });
        if (error) throw new Error(`Couldn't save items: ${error.message}`);
        added = count ?? rows.length;
      }
    }

    await db
      .from("news_sources")
      .update({
        last_fetched_at: now.toISOString(),
        last_status: "ok",
        last_error: null,
        last_item_count: added,
        etag: download.etag,
        last_modified: download.lastModified,
      })
      .eq("id", source.id);
    return { ...base, status: "ok", added };
  } catch (err) {
    const message =
      err instanceof Error
        ? err.name === "TimeoutError"
          ? "The feed took too long to answer."
          : err.message
        : "Unknown error";
    await db
      .from("news_sources")
      .update({
        last_fetched_at: now.toISOString(),
        last_status: "error",
        last_error: message.slice(0, 300),
        last_item_count: 0,
      })
      .eq("id", source.id);
    return { ...base, status: "error", added: 0, error: message };
  }
}

/** Runs `tasks` with at most `limit` in flight. */
async function pool<T, R>(items: T[], limit: number, task: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const worker = async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await task(items[i] as T);
    }
  };
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return results;
}

/**
 * Fetches every active source (or one), stores new items and prunes old ones.
 * `db` is either the editor's own client ("Fetch now") or the service-role client (scheduled job).
 */
export async function fetchSources(
  db: SupabaseClient,
  options: { sourceId?: string } = {},
): Promise<FetchSummary> {
  let query = db
    .from("news_sources")
    .select("id, name, feed_url, category_id, etag, last_modified")
    .eq("active", true);
  if (options.sourceId) query = query.eq("id", options.sourceId);
  const { data, error } = await query;
  if (error) throw new Error(`Couldn't load sources: ${error.message}`);

  const sources = (data ?? []) as SourceRow[];
  const results = await pool(sources, 4, (s) => fetchOne(db, s));

  // Housekeeping: drop old items nobody promoted.
  const cutoff = new Date(Date.now() - KEEP_DAYS * 864e5).toISOString();
  await db
    .from("news_items")
    .delete()
    .in("status", ["new", "dismissed"])
    .lt("published_at", cutoff);

  return {
    sources: sources.length,
    added: results.reduce((sum, r) => sum + r.added, 0),
    failed: results.filter((r) => r.status === "error").length,
    results,
    finishedAt: new Date().toISOString(),
  };
}

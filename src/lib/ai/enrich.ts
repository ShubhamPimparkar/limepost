import { safeFetch } from "@/lib/net";
import { embedPlaceholder, parseEmbedUrl, type Embed } from "@/lib/embeds";
import { isAllowedFeedUrl } from "@/lib/news/parse";
import { siteConfig } from "@/lib/site";

/**
 * Checks everything the AI proposed before it goes into a draft: links must exist, YouTube videos
 * come from YouTube's own search (or a confirmed oEmbed), X posts must be confirmed by X's oEmbed.
 */
const UA = `LimepostBot/1.0 (+${siteConfig.url})`;
const TIMEOUT_MS = 7_000;

export type MediaSuggestion = {
  type: "youtube" | "x";
  afterSection: number;
  query?: string;
  url?: string;
};
export type PlacedEmbed = { embed: Embed; afterSection: number; title?: string };

export type EnrichReport = {
  linksKept: number;
  linksDropped: number;
  embeds: { provider: Embed["provider"]; title?: string }[];
  embedsDropped: number;
  youtubeSearch: "ok" | "unavailable";
};

/** True if the URL answers. 401/403/405/429 still prove the page exists (many sites block bots). */
export async function urlExists(url: string): Promise<boolean> {
  if (!isAllowedFeedUrl(url)) return false;
  try {
    const res = await safeFetch(url, {
      method: "GET",
      headers: { "User-Agent": UA, Accept: "text/html,*/*;q=0.8" },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    await res.body?.cancel();
    return res.status < 400 || [401, 403, 405, 429].includes(res.status);
  } catch {
    return false;
  }
}

async function oembedOk(endpoint: string): Promise<{ ok: boolean; title?: string }> {
  try {
    const res = await fetch(endpoint, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    if (!res.ok) return { ok: false };
    const data = (await res.json().catch(() => ({}))) as { title?: string; author_name?: string };
    return { ok: true, title: data.title ?? data.author_name };
  } catch {
    return { ok: false };
  }
}

export const verifyYouTube = (embed: Embed) =>
  oembedOk(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(embed.url)}`);

export const verifyTweet = (embed: Embed) =>
  oembedOk(`https://publish.twitter.com/oembed?omit_script=1&url=${encodeURIComponent(embed.url)}`);

/**
 * YouTube Data API search. Uses YOUTUBE_API_KEY (falls back to GEMINI_API_KEY, which only works for
 * older-style Google Cloud keys with the YouTube Data API enabled). Each search costs 100 of the free
 * 10,000 daily quota units.
 */
export async function searchYouTube(
  query: string,
): Promise<{ embed: Embed; title: string } | "unavailable" | null> {
  const key = process.env.YOUTUBE_API_KEY ?? process.env.GEMINI_API_KEY;
  if (!key) return "unavailable";
  const params = new URLSearchParams({
    part: "snippet",
    type: "video",
    videoEmbeddable: "true",
    safeSearch: "strict",
    maxResults: "1",
    relevanceLanguage: "en",
    regionCode: "IN",
    q: query.slice(0, 120),
  });
  try {
    const res = await fetch(`https://www.googleapis.com/youtube/v3/search?${params}`, {
      headers: { "x-goog-api-key": key },
      signal: AbortSignal.timeout(TIMEOUT_MS),
      cache: "no-store",
    });
    // 400/401/403: key not valid for YouTube, API not enabled, or daily quota used up.
    if ([400, 401, 403].includes(res.status)) return "unavailable";
    if (!res.ok) return null;
    const data = (await res.json()) as {
      items?: { id?: { videoId?: string }; snippet?: { title?: string } }[];
    };
    const item = data.items?.[0];
    const embed = item?.id?.videoId
      ? parseEmbedUrl(`https://www.youtube.com/watch?v=${item.id.videoId}`)
      : null;
    return embed ? { embed, title: item?.snippet?.title ?? "YouTube video" } : null;
  } catch {
    return null;
  }
}

/** Markdown-style links the model wrote: [anchor](https://…) */
export const LINK_PATTERN = /\[([^\]\n]{1,120})\]\((https?:\/\/[^\s)]{4,500})\)/g;

export function collectLinks(paragraphs: string[]): string[] {
  const urls = new Set<string>();
  for (const p of paragraphs) for (const m of p.matchAll(LINK_PATTERN)) if (m[2]) urls.add(m[2]);
  return [...urls].slice(0, 10);
}

/** Verifies links and media in parallel; returns what survived. */
export async function verifyEnrichment(
  paragraphs: string[],
  media: MediaSuggestion[],
): Promise<{ links: Set<string>; placed: PlacedEmbed[]; report: EnrichReport }> {
  const candidates = collectLinks(paragraphs);
  let youtubeSearch: EnrichReport["youtubeSearch"] = "ok";

  const [linkResults, mediaResults] = await Promise.all([
    Promise.all(candidates.map(async (url) => ((await urlExists(url)) ? url : null))),
    Promise.all(
      media.slice(0, 3).map(async (m): Promise<PlacedEmbed | null> => {
        if (m.type === "youtube") {
          if (m.query) {
            const found = await searchYouTube(m.query);
            if (found === "unavailable") youtubeSearch = "unavailable";
            else if (found)
              return { embed: found.embed, title: found.title, afterSection: m.afterSection };
          }
          const embed = parseEmbedUrl(m.url);
          if (embed?.provider === "youtube") {
            const check = await verifyYouTube(embed);
            if (check.ok) return { embed, title: check.title, afterSection: m.afterSection };
          }
          return null;
        }
        const embed = parseEmbedUrl(m.url);
        if (embed?.provider !== "x") return null;
        const check = await verifyTweet(embed);
        return check.ok ? { embed, title: check.title, afterSection: m.afterSection } : null;
      }),
    ),
  ]);

  const links = new Set(linkResults.filter((u): u is string => Boolean(u)));
  const seen = new Set<string>();
  const placed = mediaResults.filter((p): p is PlacedEmbed => {
    if (!p || seen.has(p.embed.url)) return false;
    seen.add(p.embed.url);
    return true;
  });

  return {
    links,
    placed,
    report: {
      linksKept: links.size,
      linksDropped: candidates.length - links.size,
      embeds: placed.map((p) => ({ provider: p.embed.provider, title: p.title })),
      embedsDropped: Math.min(media.length, 3) - placed.length,
      youtubeSearch,
    },
  };
}

export { embedPlaceholder };

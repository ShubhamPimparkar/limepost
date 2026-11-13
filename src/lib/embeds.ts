/**
 * Social embeds: YouTube videos, X (Twitter) posts and Instagram posts.
 *
 * In stored article HTML an embed is a placeholder:
 *   <figure data-embed="youtube" data-src="https://www.youtube.com/watch?v=…"><a href="…">…</a></figure>
 * `renderEmbeds` turns placeholders into the real player/post markup when the article is shown.
 * Only URLs that pass `parseEmbedUrl` (exact hosts, strict ID formats) are ever embedded.
 */
export type EmbedProvider = "youtube" | "x" | "instagram";

export type Embed = {
  provider: EmbedProvider;
  /** Video ID, post ID or Instagram shortcode. */
  id: string;
  /** Canonical link to the original. */
  url: string;
  /** YouTube start time in seconds, when the link had one. */
  start?: number;
};

export const providerLabels: Record<EmbedProvider, string> = {
  youtube: "YouTube video",
  x: "Post on X",
  instagram: "Instagram post",
};

const YT_ID = /^[A-Za-z0-9_-]{11}$/;
const X_ID = /^\d{1,25}$/;
const IG_CODE = /^[A-Za-z0-9_-]{5,40}$/;

const hostIs = (host: string, ...domains: string[]) =>
  domains.some(
    (d) => host === d || host === `www.${d}` || host === `m.${d}` || host === `mobile.${d}`,
  );

/** "1h2m3s", "90s", "90" → seconds. */
function parseStart(value: string | null): number | undefined {
  if (!value) return undefined;
  if (/^\d+$/.test(value)) return Number(value);
  const m = value.match(/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/);
  if (!m || !m[0]) return undefined;
  const seconds = Number(m[1] ?? 0) * 3600 + Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0);
  return seconds > 0 ? seconds : undefined;
}

export function parseEmbedUrl(raw: string | null | undefined): Embed | null {
  if (!raw) return null;
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const host = url.hostname.toLowerCase();
  const parts = url.pathname.split("/").filter(Boolean);

  // ---- YouTube ----
  if (
    hostIs(host, "youtube.com", "youtube-nocookie.com", "music.youtube.com") ||
    host === "youtu.be"
  ) {
    let id: string | undefined;
    if (host === "youtu.be") id = parts[0];
    else if (parts[0] === "watch") id = url.searchParams.get("v") ?? undefined;
    else if (["shorts", "embed", "live", "v"].includes(parts[0] ?? "")) id = parts[1];
    if (!id || !YT_ID.test(id)) return null;
    const start = parseStart(url.searchParams.get("t") ?? url.searchParams.get("start"));
    return {
      provider: "youtube",
      id,
      url: `https://www.youtube.com/watch?v=${id}`,
      ...(start ? { start } : {}),
    };
  }

  // ---- X / Twitter ----
  if (hostIs(host, "x.com", "twitter.com")) {
    // /{user}/status/{id} or /i/status/{id} or /i/web/status/{id}
    const i = parts.indexOf("status");
    const id = i >= 0 ? parts[i + 1] : undefined;
    if (!id || !X_ID.test(id)) return null;
    const user = i >= 1 && parts[0] !== "i" ? parts[0] : "i";
    if (!/^[A-Za-z0-9_]{1,15}$|^i$/.test(user ?? "")) return null;
    return { provider: "x", id, url: `https://twitter.com/${user}/status/${id}` };
  }

  // ---- Instagram ----
  if (hostIs(host, "instagram.com")) {
    // /p/{code}, /reel/{code}, /tv/{code}, optionally after a username: /{user}/p/{code}
    const i = parts.findIndex((p) => p === "p" || p === "reel" || p === "reels" || p === "tv");
    const kind = i >= 0 ? parts[i] : undefined;
    const code = i >= 0 ? parts[i + 1] : undefined;
    if (!kind || !code || !IG_CODE.test(code)) return null;
    const path = kind === "reels" ? "reel" : kind;
    return { provider: "instagram", id: code, url: `https://www.instagram.com/${path}/${code}/` };
  }

  return null;
}

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** The stored placeholder for an embed (what the editor saves). */
export function embedPlaceholder(embed: Embed): string {
  return `<figure data-embed="${embed.provider}" data-src="${esc(embed.url)}"><a href="${esc(embed.url)}">${esc(
    embed.url,
  )}</a></figure>`;
}

/** Real markup for one embed. */
export function embedMarkup(embed: Embed): string {
  switch (embed.provider) {
    case "youtube": {
      // Privacy-enhanced player; no cookies until the reader presses play.
      const src = `https://www.youtube-nocookie.com/embed/${embed.id}${embed.start ? `?start=${embed.start}` : ""}`;
      return `<figure class="embed embed-youtube"><div class="embed-frame"><iframe src="${src}" title="YouTube video player" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div></figure>`;
    }
    case "x":
      // widgets.js upgrades this; without JS it stays a readable link.
      return `<figure class="embed embed-x"><blockquote class="twitter-tweet" data-dnt="true"><a href="${esc(
        embed.url,
      )}">View this post on X</a></blockquote></figure>`;
    case "instagram":
      return `<figure class="embed embed-instagram"><blockquote class="instagram-media" data-instgrm-permalink="${esc(
        embed.url,
      )}" data-instgrm-version="14"><a href="${esc(embed.url)}">View this post on Instagram</a></blockquote></figure>`;
  }
}

/**
 * Replaces embed placeholders in article HTML with real markup.
 * Returns which providers appeared, so the page only loads the scripts it needs.
 */
export function renderEmbeds(html: string): { html: string; providers: EmbedProvider[] } {
  const found = new Set<EmbedProvider>();
  const out = html.replace(
    /<figure\b[^>]*\bdata-embed="[^"]*"[^>]*>[\s\S]*?<\/figure>/gi,
    (match) => {
      const src = match.match(/\bdata-src="([^"]*)"/i)?.[1]?.replace(/&amp;/g, "&");
      const embed = parseEmbedUrl(src);
      if (!embed) return "";
      found.add(embed.provider);
      return embedMarkup(embed);
    },
  );
  return { html: out, providers: [...found] };
}

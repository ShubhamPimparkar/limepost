import type { FreeImage } from "./openverse";

/**
 * Unsplash (https://unsplash.com/documentation): free photos under the Unsplash License.
 * API terms we follow: images are shown from Unsplash's own URLs (hotlinked, never re-hosted),
 * the photo's download endpoint is pinged when it's used, and the photographer and Unsplash are
 * credited with links. Needs UNSPLASH_ACCESS_KEY. Limits: 50 requests an hour in demo mode,
 * 1,000 after Unsplash approves the app for production.
 */
const API = "https://api.unsplash.com";
const UTM = "utm_source=limepost&utm_medium=referral";

type Raw = {
  id: string;
  width: number;
  height: number;
  alt_description: string | null;
  description: string | null;
  urls: { raw: string; small: string; regular: string };
  links: { html: string; download_location: string };
  user: { name: string; links: { html: string } };
};

export const unsplashConfigured = () => Boolean(process.env.UNSPLASH_ACCESS_KEY);

const withUtm = (url: string) => `${url}${url.includes("?") ? "&" : "?"}${UTM}`;

function toImage(r: Raw): FreeImage {
  const title = (r.alt_description || r.description || "Photo").trim();
  return {
    id: `unsplash:${r.id}`,
    provider: "unsplash",
    title: title.charAt(0).toUpperCase() + title.slice(1),
    creator: r.user?.name || null,
    creatorUrl: r.user?.links?.html ? withUtm(r.user.links.html) : null,
    landingUrl: withUtm(r.links.html),
    // Unsplash's CDN resizes on the fly; this is the URL the cover uses directly.
    url: `${r.urls.raw}&w=1600&q=80&fm=webp&fit=max`,
    thumbnail: r.urls.small,
    width: r.width,
    height: r.height,
    source: "unsplash",
    licenseLabel: "Unsplash License",
    licenseUrl: withUtm("https://unsplash.com/license"),
    creditOptional: false,
    hotlink: true,
    downloadLocation: r.links.download_location,
  };
}

async function api(path: string): Promise<unknown> {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key) throw new Error("Unsplash isn't set up. Add UNSPLASH_ACCESS_KEY.");
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: `Client-ID ${key}`, "Accept-Version": "v1" },
    signal: AbortSignal.timeout(12_000),
    cache: "no-store",
  });
  if (res.status === 403 || res.status === 429)
    throw new Error("Unsplash search limit reached for this hour.");
  if (!res.ok) throw new Error(`Unsplash is not responding (${res.status}).`);
  return res.json();
}

export async function searchUnsplash(query: string, page = 1): Promise<FreeImage[]> {
  const params = new URLSearchParams({
    query: query.slice(0, 100),
    orientation: "landscape",
    content_filter: "high",
    per_page: "24",
    page: String(Math.max(1, Math.min(page, 20))),
  });
  const data = (await api(`/search/photos?${params}`)) as { results?: Raw[] };
  return (data.results ?? []).map(toImage);
}

export async function getUnsplash(rawId: string): Promise<FreeImage | null> {
  const id = rawId.replace(/^unsplash:/, "");
  if (!/^[A-Za-z0-9_-]{6,40}$/.test(id)) return null;
  return toImage((await api(`/photos/${id}`)) as Raw);
}

/** Tells Unsplash the photo was used (required by their API terms). Best effort. */
export async function trackUnsplashDownload(downloadLocation: string | null | undefined) {
  const key = process.env.UNSPLASH_ACCESS_KEY;
  if (!key || !downloadLocation?.startsWith("https://api.unsplash.com/")) return;
  await fetch(downloadLocation, {
    headers: { Authorization: `Client-ID ${key}` },
    signal: AbortSignal.timeout(8_000),
  }).catch(() => undefined);
}

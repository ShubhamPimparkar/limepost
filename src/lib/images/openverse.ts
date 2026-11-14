/**
 * Free, reusable images from Openverse (https://openverse.org): Creative Commons and public-domain
 * images from Wikimedia Commons, the WordPress Photo Directory, Flickr, NASA, StockSnap and more.
 * Only licences that allow commercial use and changes (cropping) are requested.
 * Anonymous API use allows about 20 searches a minute and 200 a day, plenty for a newsroom.
 */

const API = "https://api.openverse.org/v1/images/";
/**
 * News-friendly libraries only. Openverse also indexes nature observations, museum archives, 3D
 * models and silhouettes, which crowd out usable photos for a news cover.
 */
export const IMAGE_SOURCES = [
  "flickr",
  "wikimedia",
  "wordpress",
  "stocksnap",
  "rawpixel",
  "nasa",
  "spacex",
  "nappy",
] as const;

const USER_AGENT = "LimepostNewsroom/1.0 (+https://github.com/ShubhamPimparkar/limepost)";

export type ImageProvider = "unsplash" | "pexels" | "openverse";

export type FreeImage = {
  /** "<provider>:<provider's id>", e.g. "pexels:123456". */
  id: string;
  provider: ImageProvider;
  title: string;
  creator: string | null;
  creatorUrl: string | null;
  /** Page on the original site (Flickr, Wikimedia…) — the credit links here. */
  landingUrl: string;
  url: string;
  thumbnail: string;
  width: number | null;
  height: number | null;
  source: string;
  /** e.g. "CC BY-SA 2.0", "CC0", "Public domain". */
  licenseLabel: string;
  licenseUrl: string | null;
  /** True when the licence does not require a credit (CC0 / public domain). */
  creditOptional: boolean;
  /** Unsplash only: the image must be shown from Unsplash's own URL (their API terms). */
  hotlink?: boolean;
  /** Unsplash only: pinged when the photo is used, so the photographer gets the download count. */
  downloadLocation?: string | null;
};

type Raw = {
  id: string;
  title: string | null;
  creator: string | null;
  creator_url: string | null;
  foreign_landing_url: string;
  url: string;
  thumbnail: string;
  width: number | null;
  height: number | null;
  source: string;
  license: string;
  license_version: string | null;
  license_url: string | null;
  mature: boolean;
  unstable__sensitivity?: string[];
};

export function licenseLabel(license: string, version: string | null): string {
  const l = license.toLowerCase();
  if (l === "cc0") return "CC0";
  if (l === "pdm") return "Public domain";
  return `CC ${l.toUpperCase()}${version ? ` ${version}` : ""}`;
}

const https = (u: string | null | undefined) => (u && /^https:\/\//.test(u) ? u : null);

function toImage(r: Raw): FreeImage | null {
  const landing = https(r.foreign_landing_url);
  const url = https(r.url);
  if (!landing || !url || r.mature || (r.unstable__sensitivity?.length ?? 0) > 0) return null;
  const l = r.license.toLowerCase();
  // Belt and braces: never NonCommercial or NoDerivatives, whatever the API returns.
  if (l.includes("nc") || l.includes("nd")) return null;
  return {
    id: `openverse:${r.id}`,
    provider: "openverse",
    title: (r.title ?? "").trim() || "Untitled",
    creator: r.creator?.trim() || null,
    creatorUrl: https(r.creator_url),
    landingUrl: landing,
    url,
    thumbnail: r.thumbnail,
    width: r.width,
    height: r.height,
    source: r.source,
    licenseLabel: licenseLabel(r.license, r.license_version),
    licenseUrl: https(r.license_url),
    creditOptional: l === "cc0" || l === "pdm",
  };
}

/** Wide, large images first: they work as covers without awkward crops. */
export function coverScore(img: Pick<FreeImage, "width" | "height" | "creditOptional">): number {
  const w = img.width ?? 0;
  const h = img.height ?? 0;
  const ratio = w && h ? w / h : 0;
  let score = 0;
  if (w >= 1200) score += 3;
  else if (w >= 900) score += 2;
  else if (w >= 640) score += 1;
  if (ratio >= 1.3 && ratio <= 2.2) score += 3;
  else if (ratio >= 1.1) score += 1;
  if (img.creditOptional) score += 0.5;
  return score;
}

async function api(url: string): Promise<unknown> {
  const res = await fetch(url, {
    headers: { "User-Agent": USER_AGENT, Accept: "application/json" },
    signal: AbortSignal.timeout(15_000),
    next: { revalidate: 3600 },
  });
  if (res.status === 429) throw new Error("Openverse search limit reached. Try again in a minute.");
  if (!res.ok) throw new Error(`Openverse is not responding (${res.status}). Try again shortly.`);
  return res.json();
}

/** Searches free images, keeping the API's relevance order but lifting good cover shapes. */
export async function searchFreeImages(query: string, page = 1): Promise<FreeImage[]> {
  const q = query.trim().slice(0, 100);
  if (!q) return [];
  const params = new URLSearchParams({
    q,
    license_type: "commercial,modification",
    mature: "false",
    source: IMAGE_SOURCES.join(","),
    page_size: "20",
    page: String(Math.max(1, Math.min(page, 10))),
  });
  const data = (await api(`${API}?${params}`)) as { results?: Raw[] };
  const images = (data.results ?? []).map(toImage).filter((i): i is FreeImage => i !== null);
  return images
    .map((img, i) => ({ img, rank: coverScore(img) * 2 - i * 0.25 }))
    .sort((a, b) => b.rank - a.rank)
    .map((x) => x.img);
}

/** One image, re-read from Openverse so a browser can't hand us a different URL or licence. */
export async function getFreeImage(rawId: string): Promise<FreeImage | null> {
  const id = rawId.replace(/^openverse:/, "");
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const data = (await api(`${API}${id}/`)) as Raw;
  return toImage(data);
}

/** "Photo: “Airport” by Jane Doe, CC BY-SA 2.0" — or "Photo by Jane Doe on Pexels". */
export function creditLine(
  img: Pick<FreeImage, "title" | "creator" | "licenseLabel" | "source"> & {
    provider?: ImageProvider;
  },
) {
  if (img.provider === "pexels" || img.provider === "unsplash") {
    const site = img.provider === "pexels" ? "Pexels" : "Unsplash";
    return `Photo by ${img.creator ?? "unknown"} on ${site}`.slice(0, 300);
  }
  const who = img.creator ? ` by ${img.creator}` : "";
  const title =
    img.title !== "Untitled" ? `“${img.title.slice(0, 80)}”` : `Image via ${img.source}`;
  return `Photo: ${title}${who}, ${img.licenseLabel}`.slice(0, 300);
}

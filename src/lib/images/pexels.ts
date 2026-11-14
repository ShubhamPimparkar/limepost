import type { FreeImage } from "./openverse";

/**
 * Pexels (https://www.pexels.com/api/): free photos under the Pexels License — free for commercial
 * use, no permission needed. API terms: credit the photographer and Pexels where possible.
 * Needs PEXELS_API_KEY (free, instant). Limits: 200 requests an hour, 20,000 a month.
 */
const API = "https://api.pexels.com/v1";

type Raw = {
  id: number;
  width: number;
  height: number;
  url: string;
  alt: string | null;
  photographer: string;
  photographer_url: string;
  src: { original: string; large2x: string; large: string; medium: string; landscape: string };
};

export const pexelsConfigured = () => Boolean(process.env.PEXELS_API_KEY);

function toImage(r: Raw): FreeImage {
  return {
    id: `pexels:${r.id}`,
    provider: "pexels",
    title: r.alt?.trim() || "Photo",
    creator: r.photographer || null,
    creatorUrl: r.photographer_url || null,
    landingUrl: r.url,
    // Original, resized to 1600 px wide by Pexels' image CDN before we import it.
    url: `${r.src.original}?auto=compress&cs=tinysrgb&w=1600`,
    thumbnail: r.src.medium,
    width: r.width,
    height: r.height,
    source: "pexels",
    licenseLabel: "Pexels License",
    licenseUrl: "https://www.pexels.com/license/",
    creditOptional: false,
  };
}

async function api(path: string): Promise<unknown> {
  const key = process.env.PEXELS_API_KEY;
  if (!key) throw new Error("Pexels isn't set up. Add PEXELS_API_KEY.");
  const res = await fetch(`${API}${path}`, {
    headers: { Authorization: key },
    signal: AbortSignal.timeout(12_000),
    next: { revalidate: 3600 },
  });
  if (res.status === 429) throw new Error("Pexels search limit reached for this hour.");
  if (!res.ok) throw new Error(`Pexels is not responding (${res.status}).`);
  return res.json();
}

export async function searchPexels(query: string, page = 1): Promise<FreeImage[]> {
  const params = new URLSearchParams({
    query: query.slice(0, 100),
    orientation: "landscape",
    per_page: "24",
    page: String(Math.max(1, Math.min(page, 20))),
  });
  const data = (await api(`/search?${params}`)) as { photos?: Raw[] };
  return (data.photos ?? []).map(toImage);
}

export async function getPexels(rawId: string): Promise<FreeImage | null> {
  const id = rawId.replace(/^pexels:/, "");
  if (!/^\d{1,15}$/.test(id)) return null;
  return toImage((await api(`/photos/${id}`)) as Raw);
}

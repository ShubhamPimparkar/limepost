import { getFreeImage, searchFreeImages, type FreeImage, type ImageProvider } from "./openverse";
import { getPexels, pexelsConfigured, searchPexels } from "./pexels";
import { getUnsplash, searchUnsplash, unsplashConfigured } from "./unsplash";

export const providerLabels: Record<ImageProvider, string> = {
  unsplash: "Unsplash",
  pexels: "Pexels",
  openverse: "Openverse",
};

/** Providers this deployment can use, best first. Openverse needs no key, so it's always there. */
export function imageProviders(): ImageProvider[] {
  return [
    ...(unsplashConfigured() ? (["unsplash"] as const) : []),
    ...(pexelsConfigured() ? (["pexels"] as const) : []),
    "openverse",
  ];
}

export function searchImages(
  provider: ImageProvider,
  query: string,
  page = 1,
): Promise<FreeImage[]> {
  if (provider === "unsplash") return searchUnsplash(query, page);
  if (provider === "pexels") return searchPexels(query, page);
  return searchFreeImages(query, page);
}

/** Re-reads an image from its provider by our "<provider>:<id>" id, so the browser can't swap it. */
export function getImage(id: string): Promise<FreeImage | null> {
  if (id.startsWith("unsplash:"))
    return unsplashConfigured() ? getUnsplash(id) : Promise.resolve(null);
  if (id.startsWith("pexels:")) return pexelsConfigured() ? getPexels(id) : Promise.resolve(null);
  return getFreeImage(id);
}

import { siteConfig } from "@/lib/site";

/** Absolute URL on this site, e.g. absoluteUrl("/tech") → "https://limepost.in/tech". */
export function absoluteUrl(path = "/"): string {
  return new URL(path, siteConfig.url).toString();
}

export const postPath = (p: { categorySlug: string; slug: string }) =>
  `/${p.categorySlug}/${p.slug}`;

import { siteConfig } from "@/lib/site";

/**
 * Page-level `openGraph` replaces the layout's object instead of merging with it,
 * so every page that sets openGraph spreads this in first.
 */
export const openGraphBase = {
  siteName: siteConfig.name,
  locale: siteConfig.locale,
} as const;

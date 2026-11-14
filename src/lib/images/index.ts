/**
 * In local development, load Supabase images straight from Storage instead of through Next.js's
 * image optimizer. Some networks (VPNs, proxies, ISP DNS workarounds) make Supabase resolve to a
 * private IP on the developer's machine, and the optimizer then refuses it as an SSRF guard.
 * Production keeps full optimization (resizing, WebP, caching) and the guard.
 */
export const skipImageOptimizer = process.env.NODE_ENV === "development";

/**
 * Unsplash's API terms require their photos to be shown from Unsplash's own CDN, so those covers
 * skip our image optimizer (the URL already asks Unsplash for a resized WebP).
 */
export const mustHotlink = (src: string | null | undefined) =>
  Boolean(src?.startsWith("https://images.unsplash.com/"));

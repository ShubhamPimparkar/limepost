import { isAllowedFeedUrl } from "@/lib/news/parse";

/**
 * fetch() for URLs that come from outside (feeds, AI-suggested links, image libraries): follows
 * redirects itself and re-checks every hop, so a public URL can't bounce the server to localhost
 * or a private network address (SSRF).
 */
export async function safeFetch(
  input: string,
  init: RequestInit = {},
  maxRedirects = 4,
): Promise<Response> {
  let url = input;
  for (let hop = 0; hop <= maxRedirects; hop++) {
    if (!isAllowedFeedUrl(url)) throw new Error("Blocked address");
    const res = await fetch(url, { ...init, redirect: "manual" });
    const location = res.headers.get("location");
    if (res.status >= 300 && res.status < 400 && location) {
      await res.body?.cancel();
      url = new URL(location, url).toString();
      continue;
    }
    return res;
  }
  throw new Error("Too many redirects");
}

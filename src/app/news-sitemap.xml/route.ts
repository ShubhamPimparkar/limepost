import { content } from "@/lib/content";
import { siteConfig } from "@/lib/site";
import { escapeXml } from "@/lib/seo/rss";
import { absoluteUrl, postPath } from "@/lib/seo/url";

export const revalidate = 900;

/** Google News sitemap: only articles from the last 48 hours, at most 1,000. */
export async function GET() {
  const since = new Date(Date.now() - 48 * 60 * 60 * 1000).toISOString();
  const posts = await content.getPostsSince(since, 1000);

  const urls = posts
    .map(
      (p) => `  <url>
    <loc>${escapeXml(absoluteUrl(postPath(p)))}</loc>
    <news:news>
      <news:publication>
        <news:name>${escapeXml(siteConfig.name)}</news:name>
        <news:language>en</news:language>
      </news:publication>
      <news:publication_date>${p.publishedAt}</news:publication_date>
      <news:title>${escapeXml(p.title)}</news:title>
    </news:news>
  </url>`,
    )
    .join("\n");

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${urls}
</urlset>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=900, stale-while-revalidate=3600",
    },
  });
}

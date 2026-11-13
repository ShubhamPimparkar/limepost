import { getCategory } from "@/lib/categories";
import { content } from "@/lib/content";
import { siteConfig } from "@/lib/site";
import { buildRssFeed, rssHeaders } from "@/lib/seo/rss";
import { absoluteUrl, postPath } from "@/lib/seo/url";

export const revalidate = 900;

export async function GET() {
  const posts = await content.getLatestPosts({ limit: 30 });
  const xml = buildRssFeed({
    title: siteConfig.name,
    description: siteConfig.description,
    siteUrl: absoluteUrl("/"),
    feedUrl: absoluteUrl("/rss.xml"),
    items: posts.map((p) => ({
      title: p.title,
      link: absoluteUrl(postPath(p)),
      description: p.excerpt,
      publishedAt: p.publishedAt,
      category: getCategory(p.categorySlug)?.name,
      author: p.author.displayName,
    })),
  });
  return new Response(xml, { headers: rssHeaders });
}

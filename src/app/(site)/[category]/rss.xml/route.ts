import { categories, getCategory } from "@/lib/categories";
import { content } from "@/lib/content";
import { siteConfig } from "@/lib/site";
import { buildRssFeed, rssHeaders } from "@/lib/seo/rss";
import { absoluteUrl, postPath } from "@/lib/seo/url";

export const revalidate = 900;

export function generateStaticParams() {
  return categories.map((c) => ({ category: c.slug }));
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ category: string }> },
) {
  const category = getCategory((await params).category);
  if (!category) return new Response("Not found", { status: 404 });

  const { items } = await content.getPostsByCategory(category.slug, 1, 30);
  const xml = buildRssFeed({
    title: `${category.name} · ${siteConfig.name}`,
    description: category.description,
    siteUrl: absoluteUrl(`/${category.slug}`),
    feedUrl: absoluteUrl(`/${category.slug}/rss.xml`),
    items: items.map((p) => ({
      title: p.title,
      link: absoluteUrl(postPath(p)),
      description: p.excerpt,
      publishedAt: p.publishedAt,
      category: category.name,
      author: p.author.displayName,
    })),
  });
  return new Response(xml, { headers: rssHeaders });
}

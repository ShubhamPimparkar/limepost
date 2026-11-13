import type { MetadataRoute } from "next";
import { categories } from "@/lib/categories";
import { content } from "@/lib/content";
import { absoluteUrl, postPath } from "@/lib/seo/url";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [posts, tags, authors] = await Promise.all([
    content.getSitemapPosts(5000),
    content.getAllTags(),
    content.getAllAuthors(),
  ]);

  const newest = posts[0]?.updatedAt;

  return [
    { url: absoluteUrl("/"), lastModified: newest, changeFrequency: "hourly", priority: 1 },
    ...categories.map((c) => ({
      url: absoluteUrl(`/${c.slug}`),
      lastModified: newest,
      changeFrequency: "hourly" as const,
      priority: 0.8,
    })),
    ...posts.map((p) => ({
      url: absoluteUrl(postPath(p)),
      lastModified: p.updatedAt,
      changeFrequency: "weekly" as const,
      priority: 0.7,
    })),
    ...[
      "/newsletter",
      "/about",
      "/contact",
      "/advertise",
      "/write-for-us",
      "/privacy",
      "/terms",
    ].map((path) => ({
      url: absoluteUrl(path),
      changeFrequency: "monthly" as const,
      priority: path === "/newsletter" ? 0.6 : 0.3,
    })),
    ...tags.map((t) => ({
      url: absoluteUrl(`/tag/${t.slug}`),
      changeFrequency: "weekly" as const,
      priority: 0.4,
    })),
    ...authors.map((a) => ({
      url: absoluteUrl(`/author/${a.username}`),
      changeFrequency: "weekly" as const,
      priority: 0.5,
    })),
  ];
}
